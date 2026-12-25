// make.mjs: how picture.json came out of the first draft.  node make.mjs make-from.json picture.json
import { readFileSync, writeFileSync } from 'node:fs';
const [from, to] = process.argv.slice(2), p = JSON.parse(readFileSync(from));
const r = (v) => Math.round(v * 100) / 100, get = (id) => p.parts.find((q) => q.id === id), put = (id, ...more) => { const i = p.parts.findIndex((q) => q.id === id); p.parts.splice(i, 1, ...more); };
const set = (id, o) => Object.assign(get(id), o);
// ---- light: blue from the tip, green from the green end
for (const id of ['ray1', 'ray2']) set(id, { tone: 'blue' });
set('ray3', { tone: 'green' });
const both = (pts) => ({ ray1: { points: pts }, ray2: { points: pts.map(([x, y]) => [x, -y]) } });
Object.assign(p.stages[0].change, both([[-18.2, 0], [-12.5, 2.1], [-8.8, 2.3], [-5.7, 2.25], [9.22, 0.77]]));
set('miss1', { points: [[9.22, 0.77], [17, 0]] }); set('miss2', { points: [[9.22, -0.77], [17, 0]] });
// ---- threads all round the lens: three circles of them, tight and slack
const tight = [[[-8.8, 5.75], [-8.15, 4.05]], [[-7.95, 5.9], [-7.55, 4.3]], [[-7, 6.45], [-6.9, 4.1]]];
const slack = [[[-8.8, 5], [-8.35, 4.72], [-8.75, 4.35], [-8.2, 3.7]], [[-7.95, 5.15], [-7.55, 4.85], [-7.95, 4.45], [-7.5, 3.85]], [[-7, 5.7], [-6.55, 5.2], [-7.05, 4.6], [-6.85, 3.7]]];
const four = (a) => (a.length === 4 ? a : [0, 1, 2, 3].map((i) => a[0].map((v, k) => r(v + ((a[1][k] - v) * i) / 3))));
const ids = ['threads1', 'threads2', 'fibres'], old = get('fibres');
put('fibres2');
put('fibres', ...ids.map((id, i) => ({ id, ...(i < 2 ? {} : { name: old.name, about: 'Threads all round the lens. They hold it. Also called suspensory ligaments.' }), in: 'ring', shape: 'pipe', smooth: true, points: four(tight[i]), wide: +(process.env.TW ?? 0.38), tone: 'cream', row: { n: 10, round: 'lens' } })));
for (const n of [1, 4]) { const c = p.stages[n].change; delete c.fibres; delete c.fibres2; ids.forEach((id, i) => { c[id] = { points: four((n === 1 ? slack : tight)[i]) }; }); }
// ---- the lens in its ring, from the front
const C = (process.env.C ?? '-14.8,-10.3').split(',').map(Number), N = 16, circle = (R, n = 32) => Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * i) / n; return [r(C[0] + R * Math.sin(a)), r(C[1] + R * Math.cos(a))]; });
const star = (L, R, wave) => Array.from({ length: N }, (_, i) => {
  const a = (2 * Math.PI * i) / N, at = (d, s) => [r(C[0] + d * Math.sin(a) + s * Math.cos(a)), r(C[1] + d * Math.cos(a) - s * Math.sin(a))];
  const go = Array.from({ length: wave ? 8 : 2 }, (_, k, n = wave ? 7 : 1) => [L + ((R - L) * k) / n, wave * Math.sin((2 * Math.PI * k) / n)]);
  return [...go.map(([d, s]) => at(d, s - 0.08)), ...go.reverse().map(([d, s]) => at(d, s + 0.08))];
}).flat();
const OUT = +(process.env.R ?? 4.2), REST = [r(OUT * 0.607), r(OUT * 0.82), 0], NEAR = [r(OUT * 0.525), r(OUT * 0.68), 0.22];
p.parts.push(
  { id: 'frontRing', small: 'Ring from the front', about: 'The same ciliary muscle, seen from the front.', shape: 'path', points: circle(OUT), deep: 1.6, tone: 'red' },
  { id: 'frontHole', empty: true, in: 'frontRing', shape: 'path', points: circle(REST[1]) },
  { id: 'frontThreads', in: 'frontHole', shape: 'path', points: star(REST[0] + 0.06, REST[1], REST[2]), deep: 0.4, tone: 'cream' },
  { id: 'frontLens', small: 'Lens from the front', about: 'Threads hold it all round, like the springs of a trampoline.', in: 'frontThreads', shape: 'path', points: circle(REST[0]), deep: 1, tone: 'violet' },
  { id: 'frontLayer', in: 'frontLens', shape: 'path', points: circle(REST[0] * 0.72, 24), deep: 0.8, tone: 'sky' },
  { id: 'frontKernel', in: 'frontLayer', shape: 'path', points: circle(REST[0] * 0.42, 24), deep: 0.6, tone: 'violet' });
for (const [n, [L, R, w]] of [[1, NEAR], [4, REST]]) Object.assign(p.stages[n].change, { frontHole: { points: circle(R) }, frontThreads: { points: star(L + 0.06, R, w) }, frontLens: { points: circle(L) }, frontLayer: { points: circle(L * 0.72, 24) }, frontKernel: { points: circle(L * 0.42, 24) } });
// ---- blood vessels over the bowl: [x, degrees from straight up, going back]
const wall = [[9.4, 0], [8.89, 1.93], [8.28, 3.77], [7.3, 5.43], [5.98, 6.86], [4.4, 7.97], [2.61, 8.72], [0.71, 9.07], [-1.23, 9.02], [-3.11, 8.55]];
const deep = (x) => { const i = wall.findIndex(([a]) => a <= x); const [[a, b], [c, d]] = [wall[Math.max(0, i - 1)], wall[i]]; return a === c ? b : b + ((d - b) * (a - x)) / (a - c); };
const vessel = (id, wide, way, tone = 'red') => { const q = way.map(([x, deg]) => { const R = deep(x) - wide * 0.55, a = (deg * Math.PI) / 180; return [r(x), r(R * Math.cos(a)), r(R * Math.sin(a))]; }); return { id, shape: 'pipe', smooth: true, points: q.map((v) => [v[0], v[1]]), back: q.map((v) => v[2]), wide, tone }; };
if (!process.env.BARE) p.parts.push(
  vessel('vessel1', 0.3, [[8.2, 160], [7.6, 130], [6.6, 105], [5, 85], [3, 70], [0.5, 60], [-1.8, 54]]),
  vessel('vessel2', 0.3, [[7.7, 160], [6.4, 146], [4.6, 138], [2.4, 134], [0, 131], [-1.8, 130]]),
  vessel('vessel3', 0.22, [[4.9, 84], [3, 92], [1, 98], [-1.4, 101]]),
  vessel('vessel4', 0.22, [[3.6, 74], [2.4, 62], [1, 47], [-0.6, 40]]));
// ---- words
p.caption = 'An eye, cut in half. Two lines show light, first from one far point. Bottom left: the lens in its ring, from the front.';
p.simplified = 'Left out: the clear jelly inside. Pencil much too near; layers, threads and changes too thick; the nerve really leaves nearer the nose.';
Object.assign(p.guess, {
  q: 'You look from something far away to a pencil in your hand, and {muscle} tightens. What happens to {lens}?',
  options: ['It is pulled flatter', 'It gets thicker', 'It moves further back'],
  because: '{muscle} is a ring, like the string round the neck of a bag. Pulled tight, the ring gets smaller. {fibres} go slack and pull less, so the springy {lens} gets thicker by itself.',
});
const say = [
  'Light from a near thing still spreads, like water from a shower head. This eye is set for far and bends it too little. It would meet behind the eye (dashed), so the tip looks blurred.',
  undefined, // here the page shows `because`
  'A thick lens bends light more, so the tip is sharp now. Light from the foot of the pencil slants upwards and lands at the top. Each point gets its own spot. Together they make the picture.',
  'The retina turns light into signals, much as the chip in a camera does. They run along the nerve to the brain. There you see the pencil the right way up.',
  'Now the muscle rests and the threads are tight again. That is why looking out of the window is a break for the eyes after reading.',
];
say.forEach((t, i) => { if (t) p.stages[i].say = t; else delete p.stages[i].say; });
p.stages[1].lit = ['muscle', 'lens', 'frontRing', 'frontLens']; p.stages[4].lit = [...p.stages[1].lit];
p.stages[2].then = 'A picture of the pencil, upside down, on the retina';
set('retina', { about: 'It feels the light and turns it into signals.' });
set('nerve', { about: 'A cable of very many thin fibres. It carries the signals to the brain.' });
// The two halves of what is round must mirror each other to the last digit: else the outline turns on its way to the next step, and the lens shrinks half-way.
const even = (pts) => { const n = pts.length; return pts.map(([x, y]) => { const q = pts.find(([a, b]) => Math.abs(a - x) < 0.011 && Math.abs(b + y) < 0.011); if (!q) throw Error(`no mirror for ${x},${y}`); return [Math.max(x, q[0]), Math.sign(y) * Math.max(Math.abs(y), Math.abs(q[1]))]; }); };
for (const id of ['lens', 'layer', 'kernel', 'ring', 'muscle', 'iris', 'retina', 'choroid', 'inside', 'sclera', 'cornea']) { get(id).points = even(get(id).points); for (const s of p.stages) if (s.change?.[id]?.points) s.change[id].points = even(s.change[id].points); }
writeFileSync(to, JSON.stringify(p));
p.stages[4].then = 'The ring widens and the fibres pull the lens flatter'; set('lens', { about: 'Clear and springy. Left alone it gets thick and round.' });
writeFileSync(to, JSON.stringify(p));
