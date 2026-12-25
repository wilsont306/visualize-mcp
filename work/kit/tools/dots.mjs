// node dots.mjs [file or folder ...] : at every moment, on the page and in 3D, each name's dot lies on its own part, that of a space on
// the air in it (on the liquid only where the air is thinner than a dot), and no dot covers another, or something so fine that its own
// line ends at its edge without a dot. Without files: the examples and the drafts.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { mended } from '../src/scene/author.js';
import { draw } from '../src/scene/draw.js';
import { inked, present } from '../src/scene/model.js';
import { layout } from '../src/scene/names.js';
import { flatWho } from '../src/scene/raster.js';
import { scaled } from '../src/scene/view.js';

const given = process.argv.slice(2);
const places = given.length ? given : ['../examples', '../drafts'].map((d) => fileURLToPath(new URL(d, import.meta.url)));
const files = places.flatMap((a) => (statSync(a).isDirectory() ? readdirSync(a).filter((f) => f.endsWith('.json')).map((f) => `${a}/${f}`) : [a]));
const measure = (name) => ({ wide: name.length * 7.6 + 8, lines: 1 });
let dots = 0;
let off = 0;
let near = 0;
let wet = 0;
let crossed = 0;
/** Whether there is a square of side n where all is one of these pieces. */
function room(who, W, mine, n) {
  const run = new Uint16Array(W); // how many in a column up to here, in the row above
  for (let o = 0, row = 0; o < who.length; o++) {
    const x = o % W;
    if (!x) row = 0;
    run[x] = mine.has(who[o]) ? run[x] + 1 : 0;
    row = run[x] >= n ? row + 1 : 0;
    if (row >= n) return true;
  }
  return false;
}
for (const f of files) {
  const { problems, m } = mended(JSON.parse(readFileSync(f)));
  if (problems.length || !m) continue;
  for (const W of [230, 345, 620]) {
    const l = layout(m, W, measure);
    const v = scaled(l.v, 2);
    crossed += l.faults;
    for (let n = 0; n <= m.count; n++) {
      const pieces = m.at(n);
      const seen = { page: flatWho(pieces, v), solid: draw(pieces, v, { quick: true }).who };
      for (const side of ['page', 'solid']) {
        const tips = l.names.map((q) => ({ id: q.id, tip: q.tips[n]?.[side] })).filter((q) => q.tip);
        for (const { id, tip } of tips) {
          dots++;
          const [x, y] = tip.map((k) => Math.floor(k * 2));
          // Within a dot's own width: what is thinner than that is still hit.
          const under = (ok) => {
            for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
              const g = pieces[seen[side][(y + j) * v.W + x + i] - 1];
              if (g && present(g) && ok(g)) return true;
            }
            return false;
          };
          const self = pieces.some((g) => g.id === id && inked(g)) || under((g) => g.id === id);
          const hit = self || under((g) => g.shape === 'fill' && g.home.id === id);
          // On the liquid in a space, though there is air enough for a dot: then the name seems to be the liquid's.
          const air = new Set(pieces.flatMap((g, i) => (g.id === id && g.empty ? [i + 1] : [])));
          if (hit && !self && air.size && room(seen[side], v.W, air, 24)) {
            wet++;
            console.log(`${f.split('/').at(-1)}, ${W} wide, moment ${n}, ${side}: the dot of ${id} is on the liquid in it`);
          }
          if (!hit) {
            off++;
            console.log(`${f.split('/').at(-1)}, ${W} wide, moment ${n}, ${side}: the dot of ${id} is on ${pieces[seen[side][y * v.W + x] - 1]?.id ?? 'nothing'}`);
          }
        }
        for (let i = 0; i < tips.length; i++) for (let j = 0; j < i; j++) {
          const [a, b] = [tips[i].tip, tips[j].tip];
          const fine = [a[4], b[4]].filter((far) => far !== undefined); // how far those reach that have no dot
          if (fine.length > 1 || Math.hypot(a[0] - b[0], a[1] - b[1]) >= (fine.length ? fine[0] + 1 : 6)) continue;
          near++;
          console.log(`${f.split('/').at(-1)}, ${W} wide, moment ${n}, ${side}: the dots of ${tips[i].id} and ${tips[j].id} touch`);
        }
      }
    }
  }
}
console.log(`${files.length} pictures, ${dots} dots: ${off} beside their part, ${wet} of a space on the liquid in it, ${near} touching another, ${crossed} lines crossed or run over a dot`);
process.exitCode = off + wet + near ? 1 : 0;
