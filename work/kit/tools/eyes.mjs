// node eyes.mjs [file or folder ...] : a second pair of eyes. For some hundred dots of every moment it follows the look from the eye through the
// parts, with a geometry of its own, and says where the drawing shows something else: a wall or a surface that is missing, or stands where none is,
// or a part before the wrong one. Pictures that the check refuses are left out. Without files: the examples, the drafts and the forms below.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { mended } from '../src/scene/author.js';
import { draw } from '../src/scene/draw.js';
import { inked, model, present } from '../src/scene/model.js';
import { frame } from '../src/scene/names.js';
import { scaled } from '../src/scene/view.js';
import { looker } from './inside.mjs';

const DOTS = Number(process.env.DOTS ?? 400);
const given = process.argv.slice(2);
const places = given.length ? given : ['../examples', '../drafts'].map((d) => fileURLToPath(new URL(d, import.meta.url)));
const files = places.flatMap((a) => (statSync(a).isDirectory() ? readdirSync(a).filter((f) => f.endsWith('.json')).map((f) => `${a}/${f}`) : [a]));
const measure = (name) => ({ wide: name.length * 8.7 + 12, lines: 1 });
const box = (id, at, size, more = {}) => ({ id, shape: 'box', at, size, ...more });
const standing = { round: 'standing' };
const water = (id, room, level) => ({ id, shape: 'fill', in: room, level, tone: 'blue' });
const block = box('block', [0, 5], [16, 10], { tone: 'straw' });
const rows = { row: { n: 3, step: [5, 2.6], rows: 2 } };
const forms = {
  'two ponds that run into each other': [block, box('one', [-2, 7], [6, 8], { in: 'block', empty: true, ...standing }), box('two', [2, 7], [6, 8], { in: 'block', empty: true, ...standing }), water('a', 'one', 0.6), water('b', 'two', 0.6)],
  'rows of holes that run into each other': [block, box('hole', [-5, 8], [3, 6], { in: 'block', empty: true, ...standing, row: { n: 3, step: [5, 2], rows: 3 } }), water('a', 'hole', 0.5)],
  'ice in two rows of cups': [box('tray', [0, 2], [16, 4], { tone: 'sky' }), box('cup', [-5, 2.3], [2.2, 3.4], { in: 'tray', empty: true, ...rows }), box('ice', [-5, 2.6], [2.2, 4], { in: 'cup', tone: 'white', ...rows })],
  'shafts in a lying log': [box('log', [0, 5], [16, 10], { round: 'lying', tone: 'straw' }), { id: 'shaft', shape: 'pipe', points: [[-5, 4], [-5, 12]], wide: 1.6, in: 'log', empty: true, ...rows }, water('a', 'shaft', 0.4)],
  'water in a lying barrel': [box('barrel', [0, 4], [14, 8], { round: 'lying', tone: 'straw' }), box('room', [0, 4], [12, 6.6], { in: 'barrel', empty: true }), water('a', 'room', 0.3)],
  'water high in a lying egg': [{ id: 'egg', shape: 'oval', at: [0, 4], size: [14, 8], tone: 'cream' }, { id: 'room', shape: 'oval', at: [0, 4], size: [12, 6.6], in: 'egg', empty: true }, water('a', 'room', 0.75)],
  'wine in a lying bottle': [{ id: 'bottle', shape: 'path', points: [[0, 0], [8, 0], [10, 2], [14, 2], [14, 4], [10, 4], [8, 6], [0, 6]], round: 'lying', tone: 'green' }, { id: 'room', shape: 'path', points: [[0.5, 0.5], [7.8, 0.5], [9.8, 2.4], [15, 2.4], [15, 3.6], [9.8, 3.6], [7.8, 5.5], [0.5, 5.5]], round: 'lying', in: 'bottle', empty: true }, water('a', 'room', 0.6)],
  'water in a bent pipe and in a tube': [block, { id: 'bend', shape: 'pipe', points: [[-6, 9], [-6, 6], [6, 6], [6, 9]], wide: 2, in: 'block', empty: true }, water('a', 'bend', 0.3), { id: 'drain', shape: 'pipe', points: [[-9, 3], [9, 2]], wide: 2, in: 'block', empty: true }, water('b', 'drain', 0.5)],
  'ink in two rows of lying tubes': [block, box('tube', [-5, 6], [4, 2], { round: 'lying', in: 'block', empty: true, row: { n: 3, step: [5, 2.6], rows: 2 } }), water('a', 'tube', 0.6)],
  'a window in a round tower': [box('tower', [0, 5], [8, 10], { ...standing, tone: 'cream' }), box('room', [0, 5], [6, 8], { in: 'tower', empty: true, ...standing }), box('window', [3.5, 5], [2, 2.4], { in: 'tower', empty: true })],
};
const scene = (parts) => ({ id: 'x', caption: '', guess: { q: '', options: [], answer: 0, because: '' }, parts });
const pictures = files.map((f) => [f.split('/').at(-1).replace('.json', ''), () => { const { m, problems } = mended(JSON.parse(readFileSync(f))); return problems.length ? undefined : m; }]);
if (!given.length) for (const [name, parts] of Object.entries(forms)) pictures.push([name, () => model(scene(parts))]);

let seed = 7;
const chance = (n) => ((seed = (seed * 48271) % 2147483647) % n);
let [moments, looked, wrong] = [0, 0, 0];
for (const [name, read] of pictures) {
  const m = read();
  if (!m) continue;
  const v = scaled(frame(m, 620, measure).v, 1);
  for (let n = 0; n <= m.count; n++) {
    moments++;
    const pieces = m.at(n);
    const { who, W, H } = draw(pieces, v, { quick: true });
    const look = looker(pieces, v.eye);
    const at = (x, y) => look(...v.page(x + 0.5, y + 0.5));
    // A space shows by the wall of what it is cut into. Of two liquids that are one it doesn't matter which it is.
    const same = (k, g) => {
      const p = pieces[k - 1];
      if (!p || !g) return !p === !g;
      return p.empty ? look.airOf(g).includes(p) : p === g || (p.shape === 'fill' && g.shape === 'fill' && p.tone === g.tone);
    };
    const loose = pieces.some((g) => present(g) && g.shape === 'spring') ? (k) => k && pieces[k - 1].shape === 'spring' : () => false;
    const bad = new Map();
    for (let i = 0; i < DOTS; i++) {
      const [x, y] = [3 + chance(W - 6), 3 + chance(H - 6)];
      const k = who[y * W + x];
      let even = true; // at an edge the two may differ by a dot
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (who[(y + b) * W + x + a] !== k) even = false;
      if (!even || loose(k) || (k && inked(pieces[k - 1]))) continue;
      looked++;
      const g = at(x, y);
      if (same(k, g) || [[-2, 0], [2, 0], [0, -2], [0, 2]].some(([a, b]) => same(k, at(x + a, y + b)))) continue;
      const what = `${k ? pieces[k - 1].key : 'the desk'} is drawn where ${g ? g.key : 'nothing'} is`;
      bad.set(what, [...(bad.get(what) ?? []), `${x}, ${y}`]);
    }
    for (const [what, dots] of bad) {
      wrong++;
      console.log(`WRONG ${name}, moment ${n}: ${what}, ${dots.length} of ${DOTS} dots, such as at ${dots[0]} of ${W} x ${H}`);
    }
  }
}
console.log(`${pictures.length} pictures, ${moments} moments, ${looked} dots looked at: ${wrong} differ`);
process.exitCode = wrong ? 1 : 0;
