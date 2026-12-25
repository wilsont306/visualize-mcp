// node grid.mjs : every shape in every kind of holder, with and without round, deep, cut, row, a side to come in from, a stage.
// Takes some minutes.
// What passes the check must be laid out and drawn without a fault, at every moment and half-way between two.
import { arrows, opened, understood } from '../src/scene/author.js';
import { checkScene } from '../src/scene/check.js';
import { draw, print } from '../src/scene/draw.js';
import { layout } from '../src/scene/names.js';
import { scaled } from '../src/scene/view.js';
const guess = { q: 'What is in {a}?', options: ['Water', 'Air'], answer: 0, because: 'It is full of water.' }, measure = (n) => ({ wide: n.length * 8, lines: 1 });
const outer = { box: { shape: 'box', at: [0, 0], size: [12, 8] }, oval: { shape: 'oval', at: [0, 0], size: [12, 8] }, path: { shape: 'path', points: [[-6, -4], [6, -4], [6, 4], [-6, 4]] }, pipe: { shape: 'pipe', points: [[-6, 0], [6, 0]], wide: 6 } };
const inner = { box: { shape: 'box', at: [0, 0], size: [6, 3] }, oval: { shape: 'oval', at: [0, 0], size: [6, 3] }, path: { shape: 'path', points: [[-3, -1.5], [3, -1.5], [3, 1.5], [-3, 1.5]] }, pipe: { shape: 'pipe', points: [[-3, 1], [0, -1], [3, 1]], wide: 1 } };
const how = { plain: {}, standing: { round: 'standing' }, lying: { round: 'lying' }, deep: { deep: 2 }, row: { row: { n: 2, step: 0.5, rows: 2 } }, cut: { cut: true }, whole: { cut: false } };
const kids = { none: null, fill: { shape: 'fill', level: 0.5 }, full: { shape: 'fill', level: 1 }, box: { shape: 'box', size: [1, 1] }, oval: { shape: 'oval', size: [1, 1] }, pipe: { shape: 'pipe', points: [[-1, 0], [1, 0]], wide: 0.4 }, spring: { shape: 'spring', size: [1, 1.4] }, line: { shape: 'line', points: [[-1, 0], [1, 0]] } };
let n = 0, passed = 0; const bad = new Map(), t0 = process.cpuUsage().user, note = (kind, e, what) => { const key = `${kind} ${e.message} @ ${e.stack.split('\n')[1].trim().split('/').pop()}`; bad.set(key, [...(bad.get(key) ?? []), what]); };
for (const [o, O] of Object.entries(outer)) for (const [oh, OH] of Object.entries(how)) for (const [i, I] of Object.entries(inner)) for (const [ih, IH] of Object.entries(how)) for (const space of [true, false]) for (const [k, K] of Object.entries(kids)) for (const stage of [0, 1, 2]) {
  if (oh === 'row' || oh === 'cut' || (space && 'cut' in IH) || (stage && !K) || (!space && (k === 'fill' || k === 'full'))) continue;
  const parts = [{ id: 'a', name: 'Outer', tone: 'cream', ...O, ...OH }, { id: 'b', name: 'Inner', in: 'a', tone: 'red', ...(space && { empty: true }), ...I, ...IH }]; if (K) parts.push({ id: 'c', name: 'Thing', in: 'b', tone: 'blue', ...K, ...(stage === 2 && { hide: ['left', 'right', 'above', 'below', true][n % 5] }) });
  const s = { id: 'x', caption: 'Something cut open.', guess: stage ? { ...guess, after: 1 } : guess, parts, ...(stage && { stages: [stage === 2 ? { do: 'Go', then: 'It comes', show: 'c' } : { do: 'Go', then: 'It moves', change: { c: k === 'fill' ? { level: 0.9 } : k === 'full' ? { level: 0.2 } : k === 'pipe' || k === 'line' ? { points: [[-0.8, 0.1], [1.2, 0.1]] } : { at: [0.8, 0.2] } } }] }) };
  const what = [o, oh, i, ih, space ? 'space' : 'solid', k, stage].join(' '); n++; let r;
  try { r = checkScene(s); } catch (e) { note('CHECK', e, what); continue; }
  if (r.problems.length) continue; passed++;
  try { understood(r.m); opened(r.m); arrows(r.m); const l = layout(r.m, n % 9 ? 230 : 570, measure), v = scaled(l.v, 1 / 2); for (let q = 0; q <= r.m.count; q++) for (const t of q ? [0.5, 1] : [1]) { draw(r.m.at(q, t), v, { quick: true, lit: q > 0 }); print(r.m.at(q, t), v, { lit: q > 0 }); } } catch (e) { note('DRAW', e, what); }
}
console.log(n, 'pictures,', passed, 'pass the check,', [...bad.values()].reduce((a, l) => a + l.length, 0), 'crash,', ((process.cpuUsage().user - t0) / 1e6).toFixed(0), 's');
for (const [k, v] of bad) console.log(k, '\n  ', v.length, 'times, such as:', v.slice(0, 5).join(' | '));
