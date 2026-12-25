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
const C = (process.env.C ?? '-14.8,-11.93').split(',').map(Number), N = 16, circle = (R, n = 32) => Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * i) / n; return [r(C[0] + R * Math.sin(a)), r(C[1] + R * Math.cos(a))]; });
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
// ---- After the judge: each at its cause
const stage = (n) => p.stages[n - 1].change; // of what step n changes
// The front of the lens does most of the moving (72 of 100), about its own equator. The iris stands well before it, so that the hole and the lens have two edges.
for (const id of ['lens', 'layer', 'kernel']) { const c = stage(2)[id]; c.points = c.points.map(([x, y]) => [r(-7.5 + (x + 7.5) * (x < -7.5 ? 2.25 / 2.05 : 2.4 / 2.75)), y]); }
const irisAt = (x) => [[-9.4, 5.5], [x, 2.6], [x, -2.6], [-9.4, -5.5], [-9, -5.5], [r(x + 0.5), -2.6], [r(x + 0.5), 2.6], [-9, 5.5]];
set('iris', { points: irisAt(-10.1), tone: 'straw' }); set('pupil', { at: [-9.85, 0] }); // straw: a brown iris. Blue is the light's alone
stage(2).iris = { points: irisAt(-10.7) }; stage(2).pupil = { at: [-10.45, 0] }; stage(5).iris = { points: irisAt(-10.1) }; stage(5).pupil = { at: [-9.85, 0] };
// Light: up to the lens as in step 1. Only the thicker lens bends it more. All of it lies flat in the cut: of two whole rods that cross, one dips into the other.
Object.assign(stage(2), both([[-18.2, 0], [-12.5, 2.1], [-9.4, 2.27], [-5.38, 2], [9.35, 0]]));
set('ray3', { points: [[-17.6, -5.2], [-12.25, -2.9], [-9.5, -1.7], [-5.2, 0.4], [6.58, 6.14]] });
for (const id of ['ray1', 'ray2', 'ray3']) get(id).cut = true;
// The slack threads swing gently enough for how thick they are: a sharper bend folds their inner edge.
const swing = ([a, b], by) => { const [dx, dy] = [b[0] - a[0], b[1] - a[1]], long = Math.hypot(dx, dy); return Array.from({ length: 9 }, (_, i) => { const t = i / 8, s = by * Math.sin(2 * Math.PI * t) * Math.sin(Math.PI * t) ** 0.5; return [r(a[0] + dx * t - (dy / long) * s), r(a[1] + dy * t + (dx / long) * s)]; }); };
// Behind its bulge the muscle steps back to its thin, flat part, as in the eye. The last circle of threads begins there and runs to the back of the lens: long and free enough for the line of its name to end at on a phone.
const ringAt = (up) => { const half = [[-9.4, 5.2], ...up, [-5.2, 9.2], [-4, 10]]; return [...half, ...half.map(([x, y]) => [x, -y]).reverse()]; };
const wide = ringAt([[-8.9, 5.6], [-8, 5.75], [-7.45, 6.05], [-7.25, 6.9], [-6.2, 7.9]]);
set('ring', { points: wide }); stage(2).ring = { points: ringAt([[-8.9, 4.85], [-8, 5], [-7.45, 5.35], [-7.25, 6.35], [-6.2, 7.53]]) }; stage(5).ring = { points: wide };
tight[2] = [[-6.7, 7.58], [-6.8, 4.12]]; slack[2] = [[-6.7, 7.12], [-6.87, 3.75]];
ids.forEach((id, i) => { set(id, { points: four(tight[i]) }); stage(5)[id] = { points: four(tight[i]) }; stage(2)[id] = { points: swing([slack[i][0], slack[i].at(-1)], 0.24) }; });
// The picture lies on the retina, down into its pit.
const floor = [[8.89, -1.93], [9.4, 0], [8.89, 1.93], [8.28, 3.77], [7.3, 5.43], [5.98, 6.86], [4.4, 7.97]];
const onRetina = (y, off) => { const i = floor.findIndex(([, b]) => b >= y) || 1, [a, b, c, d] = [floor[Math.max(0, i - 2)], floor[i - 1], floor[i], floor[i + 1]], at = (t) => [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)); let t = 0; while (at(t)[1] < y && t < 1) t += 0.002; const q = at(t), n = at(t + 0.01), long = Math.hypot(n[0] - q[0], n[1] - q[1]); return [r(q[0] - (off * (n[1] - q[1])) / long), r(q[1] + (off * (n[0] - q[0])) / long)]; };
for (const [id, from, upTo, n] of [['pic1', 2.95, 6.3, 9], ['pic2', 1.15, 2.95, 6], ['pic3', 0, 1.15, 4]]) set(id, { points: Array.from({ length: n }, (_, i) => onRetina(from + ((upTo - from) * i) / (n - 1), get(id).wide / 2)) });
// The pit has a name
p.parts.splice(p.parts.findIndex((q) => q.id === 'ray1'), 0, { id: 'fovea', small: 'Fovea', about: 'A small pit in the retina. Here the eye sees sharpest.', in: 'retina', shape: 'path', points: [[8.99, 1.6], [9.12, 1.2], [9.25, 0.8], [9.36, 0.4], [9.4, 0], [9.36, -0.4], [9.25, -0.8], [9.12, -1.2], [8.99, -1.6], [9.42, -1.4], [9.62, -0.9], [9.72, -0.4], [9.74, 0], [9.72, 0.4], [9.62, 0.9], [9.42, 1.4]], round: 'lying', tone: 'cream' });
for (const id of ['ray1', 'ray2', 'ray3']) get(id).in.push('fovea');
// The retina reaches as far forward as the layer behind it, and covers its edge.
get('retina').points = get('retina').points.map(([x, y]) => (Math.abs(x + 3.53) < 0.01 ? [-4.37, Math.sign(y) * 9.38] : Math.abs(x + 3.11) < 0.01 ? [-3.98, Math.sign(y) * 8.24] : [x, y]));
// The vessels on the bowl begin at the artery.
for (const [id, at] of [['vessel1', [8.39, -3.39]], ['vessel2', [8, -4.15]]]) { get(id).points[0] = at; get(id).back[0] = 0; }
// The signals go along the fibres and not along the blood.
set('signal', { points: [[8.8, -4.17], [13.1, -6], [16.7, -7.66]] }); p.stages[3].lit = ['nerve', 'core', 'bundle1', 'bundle2'];
p.stages[2].lit = ['ray3']; // so the picture keeps the pencil's colours
p.stages[4].first = ['ray3', 'pic1', 'pic2', 'pic3']; // gone before the pencil goes
// ---- and its words
p.stages[0].then = 'Light from its tip covers a patch, not one spot';
p.simplified = 'Not drawn: clear jelly, and that the pupil gets smaller too. Too big: layers, threads, how much the lens changes. Pencil too near. Real nerve: nearer the nose.';
set('frontRing', { about: 'The same ciliary muscle, seen from the front, without the iris.' });
set('frontLens', { about: 'Held all round like a trampoline. When it thickens, it looks narrower from here.' });
// The two halves of what is round must mirror each other to the last digit: else the outline turns on its way to the next step, and the lens shrinks half-way.
const even = (pts) => { const n = pts.length; return pts.map(([x, y]) => { const q = pts.find(([a, b]) => Math.abs(a - x) < 0.011 && Math.abs(b + y) < 0.011); if (!q) throw Error(`no mirror for ${x},${y}`); return [Math.max(x, q[0]), Math.sign(y) * Math.max(Math.abs(y), Math.abs(q[1]))]; }); };
for (const id of ['lens', 'layer', 'kernel', 'ring', 'muscle', 'iris', 'retina', 'choroid', 'inside', 'sclera', 'cornea']) { get(id).points = even(get(id).points); for (const s of p.stages) if (s.change?.[id]?.points) s.change[id].points = even(s.change[id].points); }
writeFileSync(to, JSON.stringify(p));
p.stages[4].then = 'The ring widens and the fibres pull the lens flatter'; set('lens', { about: 'Clear and springy. Left alone it gets thick and round.' });
writeFileSync(to, JSON.stringify(p));
