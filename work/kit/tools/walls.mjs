// node walls.mjs [file or folder ...] : no hole where there should be a wall. Where the page shows a solid part, 3D shows that part
// or something whole and round before it, never what is behind it. And nobody looks through a space to the desk behind the thing, but where a look
// really meets nothing on its way: through a window, an ear, a slot in the top of something round. And nowhere in the picture is there a speck of the desk
// where something is: a crack between two walls. Without files: the examples, the drafts and four more.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { mended } from '../src/scene/author.js';
import { draw } from '../src/scene/draw.js';
import { inked, model } from '../src/scene/model.js';
import { frame } from '../src/scene/names.js';
import { flatWho } from '../src/scene/raster.js';
import { scaled } from '../src/scene/view.js';
import { looker } from './inside.mjs';

const given = process.argv.slice(2);
const places = given.length ? given : ['../examples', '../drafts'].map((d) => fileURLToPath(new URL(d, import.meta.url)));
const files = places.flatMap((a) => (statSync(a).isDirectory() ? readdirSync(a).filter((f) => f.endsWith('.json')).map((f) => `${a}/${f}`) : [a]));
const measure = (name) => ({ wide: name.length * 8.7 + 12, lines: 1 });
// Spaces drawn a little too large for the part they are in: what lies round that part closes them.
const scene = (parts) => ({ id: 'x', caption: '', guess: { q: '', options: [], answer: 0, because: '' }, parts });
const box = (id, at, size, more = {}) => ({ id, shape: 'box', at, size, ...more });
const closed = {
  'air in the white of an egg': [box('shell', [0, 0], [8, 10], { round: 'standing' }), box('white', [0, 0], [7, 9], { in: 'shell' }), box('air', [0, -3], [7.4, 2], { in: 'white', empty: true })],
  'a hole in the enamel of a tooth': [box('tooth', [0, 0], [8, 8], { round: 'standing' }), box('enamel', [0, 3], [8, 2], { in: 'tooth' }), box('hole', [2, 3], [1.5, 4], { in: 'enamel', empty: true, round: 'standing' })],
  'two bores as wide as each other': [box('rock', [0, 0], [36, 20], { deep: 8 }), box('seam', [0, -6], [36, 1.6], { in: 'rock' }), box('shaft', [-6, 1.4], [2, 17.2], { in: ['rock', 'seam'], empty: true, round: 'standing' }), box('way', [0, -6], [26, 2], { in: ['rock', 'seam'], empty: true, round: 'lying' })],
  'a cellar too large for its house': [box('hill', [0, 0], [20, 10]), box('house', [0, 2], [8, 6], { in: 'hill' }), box('cellar', [0, 1], [6, 8], { in: 'house', empty: true })],
};
let moments = 0;
let holes = 0;
const open = new Set();
const pictures = files.map((f) => [f.split('/').at(-1).replace('.json', ''), () => mended(JSON.parse(readFileSync(f)))]);
if (!given.length) for (const [name, parts] of Object.entries(closed)) pictures.push([name, () => ({ m: model(scene(parts)), problems: [] })]);
for (const [file, read] of pictures) {
  const { m, problems } = read();
  if (!m) continue;
  const v = scaled(frame(m, 620, measure).v, 2);
  for (let n = 0; n <= m.count; n++) {
    moments++;
    const pieces = m.at(n);
    const [page, { who, W, H }] = [flatWho(pieces, v), draw(pieces, v, { quick: true })];
    const solid = pieces.map((g) => !g.empty && !inked(g) && g.shape !== 'spring');
    const look = looker(pieces, v.eye);
    const gone = new Map(); // part -> its dots that show the desk
    for (let y = 1; y + 1 < H; y++) for (let x = 1, o = y * W + 1; x + 1 < W; x++, o++) if (page[o] && !who[o]) (gone.get(page[o]) ?? gone.set(page[o], []).get(page[o])).push([x, y]);
    // Specks of the desk that lie all in the thing.
    const been = new Uint8Array(W * H);
    let cracks = 0;
    for (let o = 0; o < W * H; o++) {
      if (who[o] || been[o]) continue;
      const speck = [o];
      been[o] = 1;
      for (let i = 0; i < speck.length; i++) {
        const [x, y] = [speck[i] % W, (speck[i] / W) | 0];
        for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (a >= 0 && b >= 0 && a < W && b < H && !who[b * W + a] && !been[b * W + a]) been[b * W + a] = speck.push(b * W + a) && 1;
      }
      if (speck.length < 60) cracks += speck.filter((d) => look(...v.page((d % W) + 0.5, ((d / W) | 0) + 0.5), 0.02)).length;
    }
    if (cracks) {
      holes++;
      console.log(`${file}, moment ${n}: ${cracks} dots of the desk in a crack${problems.length ? ' (a picture the check refuses)' : ''}`);
    }
    // Only what is whole and round stands out before the cut face. (Its dots at an edge can belong to a neighbour.)
    const stands = pieces.map((g) => !g.empty && !g.cut && g.way !== 'back');
    const under = new Map(); // what covers it, and what is covered -> dots
    for (let y = 1; y + 1 < H; y++)
      for (let x = 1, o = y * W + 1; x + 1 < W; x++, o++) {
        const [p, w] = [page[o] - 1, who[o] - 1];
        if (p < 0 || w < 0 || p === w || !solid[p] || stands[p] || stands[w] || [1, W].some((d) => page[o - d] !== page[o] || page[o + d] !== page[o])) continue;
        const pair = `${pieces[w].id} before ${pieces[p].id}`;
        under.set(pair, (under.get(pair) ?? 0) + 1);
      }
    for (const [pair, count] of under) {
      holes++;
      console.log(`${file}, moment ${n}: ${pair}, ${count} dots of the cut face`);
    }
    for (const [k, dots] of gone) {
      const name = `${file}: ${pieces[k - 1].id}`;
      const some = dots.filter((_, i) => i % Math.ceil(dots.length / 40) === 0); // of many, forty
      const torn = solid[k - 1] ? some : some.filter(([x, y]) => look(...v.page(x + 0.5, y + 0.5), 0.05));
      if (dots.length > 1 && torn.length > some.length / 20) {
        holes++;
        console.log(`${name}, moment ${n}: ${dots.length} dots of ${solid[k - 1] ? 'it are missing' : 'the desk are seen through it, where something is'}${problems.length ? ' (a picture the check refuses)' : ''}`);
      } else if (!solid[k - 1]) open.add(name);
    }
  }
}
console.log(`${pictures.length} pictures, ${moments} moments: ${holes} with a hole; ${open.size} true openings`);
process.exitCode = holes ? 1 : 0;
