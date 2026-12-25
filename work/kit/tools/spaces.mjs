// node spaces.mjs [file or folder ...] : a space takes something away, and only that. Every piece of its walls lies in the part it is cut into,
// and of that part no piece of wall is left standing in the space. Asked of the walls themselves, with a geometry of its own, at every moment.
// Without files: the examples, the drafts and the forms below.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { mended } from '../src/scene/author.js';
import { isIn, model, present } from '../src/scene/model.js';
import { solids } from '../src/scene/solid.js';
import { depth, within } from './inside.mjs';

const SLACK = 0.06; // a facet is flat where the wall is round. The thing is 10 large
const given = process.argv.slice(2);
const places = given.length ? given : ['../examples', '../drafts'].map((d) => fileURLToPath(new URL(d, import.meta.url)));
const files = places.flatMap((a) => (statSync(a).isDirectory() ? readdirSync(a).filter((f) => f.endsWith('.json')).map((f) => `${a}/${f}`) : [a]));

const box = (id, at, size, more = {}) => ({ id, shape: 'box', at, size, ...more });
const pipe = (id, points, wide, more = {}) => ({ id, shape: 'pipe', points, wide, ...more });
const hole = { empty: true, in: 'log' };
const [standing, lying] = [{ round: 'standing' }, { round: 'lying' }];
const logs = { 'a lying log': box('log', [0, 5], [16, 10], lying), 'a standing drum': box('log', [0, 5], [16, 10], standing), 'a ball': { id: 'log', shape: 'oval', at: [0, 5], size: [16, 12] }, 'a block': box('log', [0, 5], [16, 10], { deep: 9 }) };
const forms = {
  'shafts from above': pipe('hole', [[-4, 5], [-4, 12]], 1.6, { ...hole, row: { n: 3, step: [4, 2], rows: 2 } }),
  'shafts all through': pipe('hole', [[-4, -2], [-4, 12]], 1.6, { ...hole, row: { n: 3, step: 4 } }),
  'wide round holes from above': box('hole', [0, 9], [5, 8], { ...hole, ...standing }),
  'square holes from above': box('hole', [-4, 9], [2, 7], { ...hole, row: { n: 3, step: [4, 2.4], rows: 2 } }),
  'a square hole from the side': box('hole', [7, 5], [8, 3], hole),
  'a round one from the side': box('hole', [7, 5], [8, 3], { ...hole, ...lying }),
  'a slanting one': pipe('hole', [[0, 5], [9, 13]], 2, hole),
  'a ball at its edge': { id: 'hole', shape: 'oval', at: [0, 10.5], size: [5, 5], ...hole },
};
const scene = (parts) => ({ id: 'x', caption: '', guess: { q: '', options: [], answer: 0, because: '' }, parts });
const pictures = files.map((f) => [f.split('/').at(-1).replace('.json', ''), () => mended(JSON.parse(readFileSync(f))).m]);
if (!given.length)
  for (const [where, log] of Object.entries(logs))
    for (const [what, space] of Object.entries(forms))
      for (const cut of [undefined, false]) pictures.push([`${what} in ${where}${cut === false ? ', whole' : ''}`, () => model(scene([{ ...log, ...(cut === false && { cut }) }, space]))]);

let [moments, asked, wrong] = [0, 0, 0];
for (const [name, read] of pictures) {
  const m = read();
  if (!m) continue;
  for (let n = 0; n <= m.count; n++) {
    moments++;
    const pieces = m.at(n);
    const made = solids(pieces, (r) => Math.max(5, Math.min(26, Math.round(2.2 * Math.sqrt(r * 60)))));
    let mesh = made;
    if (made.next) for (let step = made.next(); ; step = made.next()) if (step.done) { mesh = step.value; break; }
    const bad = new Map();
    const say = (what, off, where) => { if (off > (bad.get(what)?.off ?? 0)) bad.set(what, { off, where, many: (bad.get(what)?.many ?? 0) + 1 }); };
    const ask = (g, q, x, y, z) => {
      asked++;
      if (g.empty) { // a wall of a space: in the part whose colour it has
        const off = -within(q, x, y, z);
        if (off > SLACK) say(`a wall of ${g.key} stands out of ${q.key}`, off, [x, y, z]);
      } else
        for (const s of pieces)
          if (s.empty && present(s) && isIn(s, g)) {
            const off = within(s, x, y, z);
            if (off > SLACK && z > 0.01) say(`a wall of ${g.key} is left in ${s.key}`, off, [x, y, z]);
          }
    };
    const { pos, who, paint, faces, count } = mesh;
    for (let k = 0; k < count; k++) {
      const [g, q] = [pieces[who[k] - 1], pieces[paint[k] - 1]];
      if (g.rise < 1 || q.rise < 1 || g.shape === 'spring') continue;
      const c = [0, 1, 2, 3].map((i) => [0, 1, 2].map((j) => pos[k * 12 + i * 3 + j]));
      const middle = [0, 1, 2].map((j) => (c[0][j] + c[1][j] + c[2][j] + c[3][j]) / 4);
      ask(g, q, middle[0], middle[1], -middle[2]);
      if (g.empty) for (const [x, y, z] of c) ask(g, q, x, y, -z);
    }
    for (const f of faces) {
      const [g, q] = [pieces[f.who - 1], pieces[f.paint - 1]];
      if (f.page || !g.empty || q.rise < 1) continue;
      for (let i = 1; i < 40; i++)
        for (let j = 1; j < 40; j++) {
          const [x, y] = [g.b[0] + ((g.b[2] - g.b[0]) * i) / 40, g.b[1] + ((g.b[3] - g.b[1]) * j) / 40];
          if (depth(f.g.loops, x, y) < 0.02 || (f.and && depth(f.and.loops, x, y) < 0.02) || f.less.some((h) => depth(h.loops, x, y) > -0.02)) continue;
          ask(g, q, x, y, -f.z);
        }
    }
    for (const [what, { off, where, many }] of bad) {
      wrong++;
      console.log(`WRONG ${name}, moment ${n}: ${what}, by ${off.toFixed(2)} of 10, at ${where.map((c) => c.toFixed(1)).join(', ')} (${many})`);
    }
  }
}
console.log(`${pictures.length} pictures, ${moments} moments, ${asked} places asked: ${wrong} walls where none should be`);
