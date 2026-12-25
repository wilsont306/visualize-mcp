// node make.mjs <out.json> : draws picture.json. What it keeps of the first drawing (gum, gaps in the bone, enamel, texts) is in make-from.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { curve, soft, inside, area } from '/home/user/work/kit/src/scene/shape.js';
const out = process.argv[2];
const old = JSON.parse(readFileSync(new URL('make-from.json', import.meta.url)));
const was = Object.fromEntries(old.parts.map((p) => [p.id, p]));
const r = (v) => Math.round(v * 100) / 100, R = (pts) => pts.map((p) => p.map(r));
const UP = 0.25;
const both = (half) => [...half, ...half.filter(([x]) => x).reverse().map(([x, y]) => [-x, y])]; // half: from left to the middle
/** A branch that gets thinner to its end. */
const taper = (line, w0, w1) => {
  const c = curve(line, false, 3), n = c.length - 1, side = [[], []];
  c.forEach((p, i) => {
    const a = c[Math.max(0, i - 1)], b = c[Math.min(n, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]), w = (w0 + (w1 - w0) * (i / n)) / 2;
    side[0].push([p[0] - ((b[1] - a[1]) / d) * w, p[1] + ((b[0] - a[0]) / d) * w]); side[1].push([p[0] + ((b[1] - a[1]) / d) * w, p[1] - ((b[0] - a[0]) / d) * w]);
  });
  return R([...side[0], ...side[1].reverse()]);
};
/** Both edges of a branch that gets thinner. */
const edges = (line, w0, w1) => { const l = taper(line, w0, w1), n = l.length / 2; return [l.slice(0, n), l.slice(n).reverse()]; };
/** Where edge a first meets edge b, both counted from their lower ends; from the upper end of a down. */
const meet = (a, b) => {
  for (let i = a.length - 2; i >= 0; i--) for (let j = 0; j < b.length - 1; j++) {
    const [p, q, u, v] = [a[i], a[i + 1], b[j], b[j + 1]], d = (q[0] - p[0]) * (v[1] - u[1]) - (q[1] - p[1]) * (v[0] - u[0]);
    if (!d) continue;
    const t = ((u[0] - p[0]) * (v[1] - u[1]) - (u[1] - p[1]) * (v[0] - u[0])) / d, k = ((u[0] - p[0]) * (q[1] - p[1]) - (u[1] - p[1]) * (q[0] - p[0])) / d;
    if (t >= 0 && t <= 1 && k >= 0 && k <= 1) return { i, j, at: [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t] };
  }
  throw new Error('no meeting');
};
const tree = (one, two, three) => {
  const [al, ar] = edges(...one), [bl, br] = edges(...two), [cl, cr] = edges(...three);
  const ab = meet(ar, bl), bc = meet(br, cl), cb = meet(cr, br), ba = meet(br, ar);
  return R([...al, ...ar.slice(ab.i + 1).reverse(), ab.at, ...bl.slice(ab.j + 1), ...br.slice(bc.i + 1).reverse(), bc.at, ...cl.slice(bc.j + 1), ...cr.slice(cb.i + 1).reverse(), cb.at, ...br.slice(ba.i + 1, cb.j + 1).reverse(), ba.at, ...ar.slice(0, ba.j + 1).reverse()]);
};
const FLOOR = -16.6, NECK = -0.3;

// ---- outlines
const enamel = was.enamel.points;
const top = (x) => { // the surface of the groove
  const l = soft(enamel, 24); let y = -9;
  l.forEach((p, i) => { const q = l[(i + 1) % l.length]; if ((p[0] - x) * (q[0] - x) <= 0 && p[0] !== q[0]) y = Math.max(y, p[1] + ((x - p[0]) / (q[0] - p[0])) * (q[1] - p[1])); });
  return y;
};
const dentin = [[4.62, NECK], [-4.62, NECK], [-4.55, 0.6], [-4.35, 1.8], [-4.15, 3], [-3.85, 4.1], [-3.35, 4.75], [-2.7, 4.9], [-1.7, 4.5], [-0.8, 4.1], [0, 3.95], [0.8, 4.1], [1.7, 4.45], [2.7, 4.85], [3.35, 4.7], [3.85, 4], [4.15, 2.9], [4.35, 1.7], [4.55, 0.55]];
const root = [[-4.55, -0.34], [-4.5, -0.3], [4.5, -0.3], [4.55, -0.34], [4.6, -2], [4.55, -4], [4.45, -6], [4.4, -8], [4.35, -10], [4.15, -11.6], [3.7, -12.5], [3.1, -12.3], [2.7, -11], [2.35, -9], [1.9, -7], [1.3, -5.2], [0.65, -4.2], [0, -3.9], [-0.65, -4.2], [-1.15, -5.2], [-1.5, -7], [-1.75, -9], [-1.95, -11], [-2.25, -12.3], [-2.8, -12.6], [-3.3, -11.8], [-3.7, -10], [-4, -8], [-4.25, -6], [-4.5, -4], [-4.6, -2]];
const pulp = was.pulp.points;

// The decay at each step: its right lower edge from the middle to the side, its shoulder, its neck; and the cave in it.
// neck: how wide the hole in the enamel is. Its top follows the groove.
const UM = +(0.85), US = +(0.2); const mouth = (w, up) => (up === UP && w > 1 ? [[-w, US + top(w)], [-w / 2, (US + UM) / 2 + top(w / 2)], [0, UM + top(0)]] : [[-w, up + top(w)], [-w / 2, up + top(w / 2)], [0, up + top(0)]]);
const body = (w, side) => { const l = both([[0, side[0][1]], ...side.slice(side[0][0] ? 0 : 1).map(([x, y]) => [-x, y])].reverse()); return l; };
const shape = (neck, low, up) => { // low: from the shoulder in the enamel down to the middle, x to the left
  const left = [...low.map(([x, y]) => [-x, y])];
  const right = [...low].reverse().filter(([x]) => x);
  const m = mouth(neck, up);
  return R([m[0], ...left, ...right, ...[...m].reverse().slice(1).map(([x, y]) => [-x, y]).reverse().slice(0)].filter((p, i, a) => a.findIndex((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-9) === i)).concat(R(mouth(neck, up).slice(1).reverse()).filter(([x]) => x > -neck && x <= 0 && neck > 1 || x === 0));
};
const ring = (neck, low, up) => { // counted round: mouth from left to right over the middle, then down the right side, along the bottom, up the left
  const m = mouth(neck, up), all = [...m, ...m.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
  const right = low, left = [...low].reverse().filter(([x]) => x).map(([x, y]) => [-x, y]);
  const l = R([...all, ...right, ...left]);
  return l;
};

const decay = {
  1: ring(0.5, [[0.7, 5.5], [0.85, 5.1], [0.95, 4.8], [0.8, 4.6], [0.35, 4.5], [0, 4.47]], 0),
  2: ring(0.55, [[0.75, 5.3], [1.1, 4.62], [2, 4.78], [2.6, 4.82], [2.8, 4.45], [2.4, 3.85], [1.7, 3.4], [0.9, 3.1], [0, 2.98]], UP),
  3: ring(0.6, [[0.85, 5.3], [1.2, 4.72], [2.4, 4.98], [3.2, 4.8], [3.35, 4.3], [2.75, 3.72], [1.8, 3.3], [0.95, 2.6], [0, 2.25]], UP),
  4: ring(1.7, [[1.75, 5.8], [2, 5.15], [3.2, 5], [3.55, 4.5], [3.2, 3.75], [2.3, 3.42], [1.6, 3.05], [0.9, 2.2], [0, 1.78]], UP),
  5: ring(1.7, [[1.75, 5.8], [2, 5.15], [3.25, 5], [3.65, 4.4], [3.3, 3.2], [2.6, 2.45], [1.7, 1.75], [0.9, 1.05], [0, 0.75]], UP),
};
const hole = {
  1: ring(0.25, [[0.24, 5.63], [0.2, 5.5], [0.11, 5.42], [0, 5.4]], -0.03),
  2: ring(0.33, [[0.33, 5.4], [0.5, 4.5], [1.2, 4.35], [1.9, 4.42], [1.8, 4.05], [1.3, 3.72], [0.75, 3.55], [0, 3.48]], 1.1),
  3: ring(0.38, [[0.4, 5.4], [0.7, 4.6], [1.8, 4.5], [2.55, 4.45], [2.3, 4.02], [1.5, 3.62], [0.8, 3.1], [0, 2.8]], 1.1),
  4: ring(1.45, [[1.45, 5.8], [1.65, 5], [2.7, 4.6], [2.65, 4.2], [2, 3.85], [1.3, 3.4], [0.7, 2.7], [0, 2.35]], 1.1),
  5: ring(1.45, [[1.45, 5.8], [1.65, 5], [2.75, 4.6], [2.85, 4.1], [2.3, 3.2], [1.5, 2.4], [0.75, 1.75], [0, 1.4]], 1.1),
};

// ---- tubes: from the enamel, or from the decay, into the pulp
const inPulp = soft(pulp, 24), inDentin = soft(dentin, 24);
const tubes = [];
const lines = [[4.2, 1.3, 3.05, 0.1], [4.05, 2.6, 2.95, 1.2], [3.95, 3.5, 2.8, 2.1], [3.5, 4.45, 2.55, 3], [2.7, 4.75, 2.2, 3.3], [1.9, 4.4, 1.75, 2.85], [1.2, 4.1, 1.25, 2.15], [0.45, 3.85, 0.5, 1.7]];
lines.forEach(([a, b, c, d], i) => [-1, 1].forEach((s) => {
  const at = (t) => [s * (a + (c - a) * t), b + (d - b) * t], step = 0.002, len = Math.hypot(c - a, d - b);
  let t0 = 0.3; while (inside(inDentin, ...at(t0))) t0 -= step; t0 += 0.05 / len; // just inside the edge of the dentin
  let t1 = 0.5; while (!inside(inPulp, ...at(t1)) && t1 < 2) t1 += step; t1 += 0.12 / len;
  const cut = (n) => { const l = soft(decay[n], 24); let t = t1; while (t > t0 && !inside(l, ...at(t))) t -= step; return Math.max(t0, t > t0 ? t - 0.03 / len : t0); };
  const long = (n) => (t1 - cut(n)) * len;
  tubes.push({ id: `tube${2 * i + (s > 0 ? 1 : 0)}`, end: R([at(t1)])[0], start: R([at(t0)])[0], at2: R([at(cut(2))])[0], at3: R([at(cut(3))])[0], at4: R([at(cut(4))])[0], long: [2, 3, 4, 5].map(long) });
}));
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const move = (n) => Object.fromEntries(tubes.filter((t) => !same(t[`at${n}`], n === 2 ? t.start : t[`at${n - 1}`]) && t.long[n - 2] > 0.3).map((t) => [t.id, { points: [t[`at${n}`], t.end] }]));
const gone = (n) => tubes.filter((t) => t.long[n - 2] <= 0.3 && (n === 2 || t.long[n - 3] > 0.3)).map((t) => t.id);
console.log('tubes long at 2,3,4,5', tubes.map((t) => `${t.id}:${t.long.map((v) => v.toFixed(1))}`).join(' '));

// ---- parts
const P = [];
const add = (o) => P.push(o);
add({ ...was.behind, smooth: true, points: [[-4.7, 1], [-5.05, 3.2], [-4.85, 5.1], [-4.25, 6.4], [-3.3, 7.1], [-2.3, 7.15], [-1.3, 6.75], [-0.65, 6.46], [0, 6.34], [0.65, 6.43], [1.3, 6.7], [2.3, 7.05], [3.3, 7], [4.25, 6.3], [4.85, 5], [5.05, 3.2], [4.7, 1]] });
add({ ...was.bone, about: 'Full of small gaps, like a sponge. It has a socket for each root.', points: [[-9.6, FLOOR], [-9.6, -1.9], [9.6, -1.9], [9.6, FLOOR]] });
add(was.gum);
for (let i = 0; i <= 36; i++) add(was[`gap${i}`]);
add(was.lig);
add({ ...was.enamel });
add({ id: 'root', name: 'Root', about: 'It holds the tooth in the bone. Under a thin skin it is dentin too.', in: ['lig', 'bone', 'gum', 'enamel'], shape: 'path', smooth: true, points: root, round: 'all', tone: 'straw' });
add({ id: 'dentin', name: 'Dentin', about: 'Softer than enamel. Its fine tubes lead to the pulp.', in: ['enamel', 'root'], shape: 'path', smooth: true, points: dentin, round: 'all', tone: 'straw' });
add({ id: 'pocket', hide: true, empty: true, in: ['bone', 'lig'], shape: 'path', smooth: true, points: [[-3.3, -12.15], [-4.15, -12.6], [-4.4, -13.4], [-3.85, -14.3], [-2.8, -14.6], [-1.75, -14.3], [-1.2, -13.4], [-1.45, -12.6], [-2.2, -12.15]], round: 'all' });
const wire = { shape: 'pipe', smooth: true };
add({ id: 'nerveLow', in: ['bone', 'lig', 'root', 'pocket'], ...wire, points: [[-2.5, FLOOR], [-2.72, -14.5], [-2.81, -13]], wide: 0.36, tone: 'cream' });
add({ id: 'arteryLow', in: ['bone', 'lig', 'root'], ...wire, points: [[3, FLOOR], [3.12, -14.5], [3.19, -13]], wide: 0.28, tone: 'red' });
add({ id: 'veinLow', in: ['bone', 'lig', 'root', 'arteryLow'], ...wire, points: [[3.68, FLOOR], [3.66, -14.5], [3.61, -13]], wide: 0.28, tone: 'blue' });
add({ ...was.pulp, about: 'The soft middle. While it lives, nerves and blood run in it.' });
for (const t of tubes) add({ id: t.id, in: ['dentin', 'pulp'], shape: 'pipe', points: [t.start, t.end], wide: 0.09, tone: 'cream', ...(t.id === 'tube12' && { small: was.tube12.small, about: was.tube12.about }) });
add({ id: 'nerve', name: 'Nerve', about: 'The alarm wire. It runs on through the jaw to the brain.', in: ['pulp', 'bone', 'lig', 'root', 'nerveLow'], ...wire, points: [[-2.82, -13.06], [-2.72, -10.5], [-2.55, -8.5], [-2.3, -6], [-2, -3.5], [-1.8, -1.4], [-1.8, -0.5]], wide: 0.36, tone: 'cream' });
const twig = { shape: 'path', deep: 0.16, tone: 'cream' };
add({ id: 'nerve1', in: ['nerve', 'pulp'], ...twig, points: tree([[[-1.8, -1], [-1.8, -0.4], [-1.84, 0.5], [-2, 1.5], [-2.14, 2.65]], 0.36, 0.08], [[[-1.78, -0.5], [-1.55, 0.05], [-1.32, 0.7], [-1.22, 1.45]], 0.24, 0.08], [[[-1.5, 0.15], [-1.1, 0.55], [-0.65, 0.85], [-0.25, 1.2]], 0.17, 0.08]) });
add({ id: 'artery', small: 'Artery', about: 'A pipe for fresh blood, on its way from the heart.', in: ['pulp', 'bone', 'lig', 'root', 'arteryLow'], ...wire, points: [[3.2, -13.06], [3.14, -10.5], [2.98, -8.5], [2.7, -6], [2.35, -3.5], [2.02, -1.5], [1.75, -0.4], [1.6, 0.7], [1.6, 1.6], [1.7, 2.1], [1.87, 2.27], [2, 2.28]], wide: 0.28, tone: 'red' });
add({ id: 'vein', small: 'Vein', about: 'A pipe for used blood, on its way back to the heart.', in: ['pulp', 'bone', 'lig', 'root', 'artery', 'veinLow'], ...wire, points: [[3.6, -13.06], [3.56, -10.5], [3.38, -8.5], [3.12, -6], [2.75, -3.5], [2.5, -1.5], [2.42, 0], [2.36, 1.5], [2.28, 2.05], [2.12, 2.27], [1.98, 2.28]], wide: 0.28, tone: 'blue' });
add({ id: 'decay', name: 'Decay', about: 'Here acid has made the tooth soft.', hide: true, in: ['enamel', 'dentin', 'pulp'], shape: 'path', points: decay[1], round: 'all', smooth: true, tone: 'grey' });
const film = (() => { const xs = [-2.2, -1.65, -1.1, -0.55, 0, 0.55, 1.1, 1.65, 2.2]; const l = xs.map((x) => [x, top(x) - 0.02]), u = xs.map((x) => [x, top(x) + (Math.abs(x) > 2 ? 0.12 : 0.34)]).reverse(); return R([...l, ...u]); })();
add({ id: 'plaque', small: 'Plaque', about: 'A sticky film of bacteria. They turn sugar into acid.', hide: true, in: ['enamel', 'decay'], shape: 'path', points: film, deep: 1.1, smooth: true, tone: 'green' });
add({ id: 'hole', hide: true, empty: true, in: ['decay', 'enamel', 'dentin', 'plaque'], shape: 'path', points: hole[1], round: 'all', smooth: true });
const germs = { 2: [[-1, 3.98], [1, 3.98], [0, 3.76]], 3: [[-1.45, 3.9], [1.4, 3.88], [0.05, 3.1]], 4: [[-1.75, 4], [1.6, 3.85], [0.05, 2.65]], 5: [[-1.8, 3], [1.65, 2.85], [0.05, 1.72]] };
germs[2].forEach((at, i) => add({ id: `germ${i}`, in: ['hole', 'decay'], hide: true, shape: 'oval', at, size: [0.5, 0.32], tone: 'green', ...(i === 2 && { small: 'Bacteria', about: 'They live on sugar and make acid. Real ones are far smaller.' }) }));
add({ id: 'cold', shape: 'box', at: [-7.6, 8.3], size: [3.4, 1.7], corner: 0.3, deep: 0.4, tone: 'sky', print: 'Cold', hide: 'left' });
add({ id: 'sip', shape: 'arrow', smooth: true, points: [[-6.1, 8.7], [-4.4, 9.2], [-1.8, 8.9], [-0.3, 7.3], [0, 4.4]], hide: true });
const canalAt = (y) => { const xs = []; const l = soft(pulp, 24); l.forEach((p, i) => { const q = l[(i + 1) % l.length]; if ((p[1] - y) * (q[1] - y) <= 0 && p[1] !== q[1]) { const x = p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0]); if (x > 0) xs.push(x); } }); return [Math.min(...xs), Math.max(...xs)]; };
// The canals of the roots, as wide as the pulp was there, filled.
const canal = (s) => { // from its lower end up the outside, over, and down the inside
  const at = (y) => { const l = soft(pulp, 24), xs = []; l.forEach((p, i) => { const q = l[(i + 1) % l.length]; if ((p[1] - y) * (q[1] - y) <= 0 && p[1] !== q[1]) { const x = p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0]); if (x * s > 0) xs.push(x); } }); return [Math.min(...xs), Math.max(...xs)]; };
  const ys = [-12.2, -10.5, -8.5, -6, -4.2, -3.35, -3.28], e = ys.map(at);
  return R([...ys.map((y, i) => [e[i][0], y]), ...ys.map((y, i) => [e[i][1], y]).reverse()]);
};
const filling = (() => {
  const [lo, hi] = canalAt(-3.3);
  const right = [[1.76, 5.8], [2, 5.17], [3.2, 5.02], [3.66, 4.4], [3.35, 3.3], [2.95, 2], [2.85, 0], [2.93, -1.6], [hi, -3.22], [hi, -3.3], [lo, -3.3], [lo, -3.22], [1.3, -1.95]];
  const m = [[-1.7, top(1.7)], [-0.85, top(0.85)], [0, top(0)], [0.85, top(0.85)], [1.7, top(1.7)]];
  return R([...m, ...right, [0, -1.52], ...[...right].reverse().map(([x, y]) => [-x, y])]);
})();
add({ id: 'filling', small: 'Filling', about: 'It shuts the hole and the empty root canals. Nothing gets in.', hide: true, cut: true, in: ['enamel', 'dentin', 'root'], shape: 'path', print: 'Filling', points: filling, smooth: true, round: 'all', tone: 'sky' });
add({ ...was.seal, points: canal(-1), smooth: true, small: undefined, about: undefined, cut: true, in: ['filling', 'dentin', 'root', 'lig', 'bone'], tone: 'sky' });
add({ ...was.seal2, points: canal(1), smooth: true, cut: true, in: ['filling', 'dentin', 'root', 'lig', 'bone'], tone: 'sky' });
add({ id: 'pus', small: 'Abscess', about: 'A pocket of pus. The bone has given way to it.', hide: true, in: ['pocket', 'bone', 'lig', 'root', 'pulp', 'nerveLow', 'nerve'], shape: 'path', smooth: true, points: P.find((p) => p.id === 'pocket').points, round: 'all', tone: 'green', print: 'Pus' });

const dead = ['nerve', 'nerve1', 'artery', 'vein'];
const S = old.stages.map((s) => structuredClone(s));
Object.assign(S[0], { then: 'Acid makes a tiny pit in the enamel. Nothing hurts', say: 'Bacteria in the sticky film eat the sugar and make acid. Over months, the acid takes the hard stuff out of the enamel, bit by bit. Enamel has no nerves, so you feel nothing.', show: ['plaque', 'decay', 'hole'], first: ['plaque'], lit: ['decay'] });
Object.assign(S[1], { hide: gone(2), change: { decay: { points: decay[2] }, hole: { points: hole[2] }, ...move(2) } });
Object.assign(S[2], { hide: gone(3), lit: ['nerve', 'nerve1', 'nerveLow'], change: { decay: { points: decay[3] }, hole: { points: hole[3] }, ...Object.fromEntries(germs[3].map((at, i) => [`germ${i}`, { at }])), ...move(3) } });
const short4 = tubes.filter((t) => t.long[1] > 0.3 && !same(t.at4, t.at3)).map((t) => t.id);
Object.assign(S[3], { do: 'Let it get close to the pulp', then: 'The pulp gets sore and throbs', say: 'A hurt finger has room to swell. The pulp has none: hard walls stand all round it. So it presses on its own nerve. Now the tooth hurts all by itself.', hide: ['cold', 'sip', ...short4], lit: ['nerve', 'nerve1', 'nerveLow'], change: { decay: { points: decay[4] }, hole: { points: hole[4] }, ...Object.fromEntries(germs[4].map((at, i) => [`germ${i}`, { at }])), pulp: { tone: 'violet' } } });
const cut5 = tubes.filter((t) => !short4.includes(t.id) && t.long[3] < t.long[1] - 0.02).map((t) => t.id);
Object.assign(S[4], { do: 'Wait even longer', then: 'Decay breaks in, the pulp dies, pus gathers at the root', show: ['pocket', 'pus'], hide: cut5, lit: ['pus'], change: {
  decay: { points: decay[5] }, hole: { points: hole[5] }, ...Object.fromEntries(germs[5].map((at, i) => [`germ${i}`, { at }])),
  pulp: { tone: 'green' }, ...Object.fromEntries(dead.map((id) => [id, { tone: 'grey' }])),
  nerve1: { tone: 'grey', points: tree([[[-1.8, -1], [-1.8, -0.55], [-1.86, 0.1], [-1.98, 0.8], [-2.1, 1.5]], 0.36, 0.1], [[[-1.78, -0.7], [-1.6, -0.25], [-1.45, 0.3], [-1.38, 0.85]], 0.24, 0.1], [[[-1.56, -0.15], [-1.2, 0.1], [-0.85, 0.28], [-0.5, 0.5]], 0.17, 0.1]) },
  artery: { tone: 'grey', points: [[3.2, -13.06], [3.14, -10.5], [2.98, -8.5], [2.7, -6], [2.35, -3.5], [2.02, -1.5], [1.8, -0.7], [1.64, 0], [1.68, 0.6], [1.82, 0.92], [1.95, 0.98], [2.02, 0.98]] }, vein: { tone: 'grey', points: [[3.6, -13.06], [3.56, -10.5], [3.38, -8.5], [3.12, -6], [2.75, -3.5], [2.5, -1.5], [2.43, -0.4], [2.36, 0.5], [2.22, 0.9], [2.08, 0.98], [2, 0.98]] },
  nerveLow: { points: [[-2.5, FLOOR], [-2.62, -15.4], [-2.72, -14.4]] }, arteryLow: { points: [[3, FLOOR], [3.02, -13.9], [3.08, -13.54], [3.22, -13.26], [3.36, -13.22]] }, veinLow: { points: [[3.68, FLOOR], [3.66, -13.9], [3.6, -13.54], [3.46, -13.26], [3.32, -13.22]] } } });
Object.assign(S[5], { say: 'The tooth can chew again, often under a crown, but feels no cold any more. The bone can grow back over the next months. Caught early, one small filling would have been enough.', show: ['seal', 'seal2', 'filling'], hide: ['pulp', 'decay', 'hole', 'pus', 'germ0', 'germ1', 'germ2', 'plaque'], first: ['pulp', 'decay', 'hole', 'pus', 'germ0', 'germ1', 'germ2', 'plaque'], lit: ['filling', 'seal', 'seal2'] });
for (const s of S) if (s.hide && !s.hide.length) delete s.hide;
const pic = { ...old, simplified: 'Too thick: nerve, vessels, tubes. Far too big: bacteria. No finest branches. In truth nerve and vessels run in every root, and root and crown have no seam.', parts: P, stages: S };
writeFileSync(out, JSON.stringify(pic));
console.log(P.length, 'parts', JSON.stringify(pic).length, 'letters; simplified', pic.simplified.length);
