// node rows.mjs : rows of holes that go back. Seen from above, there is a hole where one is, with what is in it, and the block where none is.
import { draw } from '../src/scene/draw.js';
import { model } from '../src/scene/model.js';
import { frame } from '../src/scene/names.js';
import { scaled } from '../src/scene/view.js';

const measure = (name) => ({ wide: name.length * 8.7 + 12, lines: 1 });
const row = (n, step, rows) => ({ row: { n, step, rows } });
const blocks = {
  'a straight block': { shape: 'box', at: [0, 2], size: [16, 4], deep: 10 },
  'one with no depth of its own': { shape: 'box', at: [0, 2], size: [16, 4] },
  'one that is said to be too thin': { shape: 'box', at: [0, 2], size: [16, 4], deep: 2 },
  'a round pan, cut': { shape: 'box', at: [0, 2], size: [16, 4], round: 'standing' },
  'a round pan, whole': { shape: 'box', at: [0, 2], size: [16, 4], round: 'standing', cut: false },
  'a pan with a sloping side': { shape: 'path', points: [[-7, 0], [7, 0], [8, 4], [-8, 4]], round: 'standing' },
};
const holes = {
  'round holes': { shape: 'box', at: [-4, 2.5], size: [2.4, 3], round: 'standing', ...row(3, [4, 3], 2) },
  'straight holes': { shape: 'box', at: [-3, 2.5], size: [2, 3], ...row(3, 3, 2) },
  shafts: { shape: 'pipe', points: [[-4, 1], [-4, 4.5]], wide: 1.6, ...row(5, [2, 2], 3) },
  'holes with a slope': { shape: 'path', points: [[-4.9, 4], [-4.5, 1], [-3.5, 1], [-3.1, 4]], ...row(3, [4, 3], 2) },
};
const fillings = { empty: [], 'with a liquid': [{ id: 'water', name: 'Water', in: 'hole', shape: 'fill', level: 0.6 }], 'with a ball': [{ id: 'ball', name: 'Ball', in: 'hole', shape: 'oval', size: [1, 1] }] };

let [bad, tried] = [0, 0];
for (const [b, block] of Object.entries(blocks))
  for (const [h, hole] of Object.entries(holes))
    for (const [f, filling] of Object.entries(fillings)) {
      const m = model({ id: 'x', caption: '', guess: {}, parts: [{ id: 'block', name: 'Block', ...block }, { id: 'hole', name: 'Hole', in: 'block', empty: true, ...hole }, ...filling] });
      const pieces = m.at(0);
      const v = scaled(frame(m, 700, measure).v, 1);
      const { who } = draw(pieces, v, {});
      const top = pieces[0].b[3];
      const all = pieces.filter((g) => g.id === 'hole');
      const far = pieces[0].way === 'back' ? pieces[0].far : pieces[0].w / 2;
      const wrong = [];
      for (let x = pieces[0].b[0] + 0.15; x < pieces[0].b[2]; x += 0.13)
        for (let z = 0.15; z < far - 0.1; z += 0.13) {
          if (pieces[0].way !== 'back' && Math.hypot(x - pieces[0].axis, z) > far - 0.15) continue;
          const [c, r] = v.px(x, top, -z).map(Math.floor);
          const edge = (g) => (g.way === 'back' ? Math.max(Math.abs(x - g.cx) - g.w / 2, Math.abs(z - g.back - g.far / 2) - g.far / 2) : Math.hypot(x - g.cx, z - g.back) - g.w / 2); // below 0: in there
          const near = all.reduce((a, g) => (edge(g) < edge(a) ? g : a));
          if (Math.abs(edge(near)) < 0.1) continue; // on the rim itself
          const g = pieces[who[r * v.W + c] - 1];
          const right = edge(near) < 0 ? g && g.id !== 'block' && g.i === near.i : g?.id === 'block';
          tried++;
          if (!right) wrong.push(`${x.toFixed(2)}, ${z.toFixed(2)} behind: ${g?.key ?? 'the desk'}, not ${edge(near) < 0 ? near.key : 'the block'}`);
        }
      if (wrong.length) console.log(`WRONG in ${b} with ${h}, ${f}: ${wrong.length} places, such as ${wrong[0]}`), (bad += wrong.length);
    }
console.log(`${tried} places on ${Object.keys(blocks).length * Object.keys(holes).length * Object.keys(fillings).length} blocks looked at, ${bad} wrong`);
process.exitCode = bad ? 1 : 0;
