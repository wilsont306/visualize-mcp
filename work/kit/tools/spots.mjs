// node spots.mjs <picture.json or folder> ... : the spots that the lines of names end at. Does each lie on what the name says, and does a press there mean that name?
// From far, and near every part; at every stage; on a wide picture with the mouse and on a phone's with a finger. Without a browser. Says each that is wrong.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { whole } from '../src/scene/draw.js';
import { inked, model } from '../src/scene/model.js';
import { CELL, layout } from '../src/scene/names.js';
import { nearby, pressed, stand, survey } from '../src/scene/near.js';
import { lines, measure } from './see.mjs';
const files = process.argv.slice(2).flatMap((f) => (statSync(f).isDirectory() ? readdirSync(f).filter((q) => q.endsWith('.json')).sort().map((q) => `${f}/${q}`) : [f]));
const REACH = { mouse: 2, finger: 5 }; // as in src/page/scene.js
let looked = 0, bad = 0;
for (const file of files) {
  const m = model(JSON.parse(readFileSync(file)));
  for (const [W, hand] of [[685, 'mouse'], [356, 'finger']]) {
    const l = layout(m, W, measure);
    for (let n = 0; n <= m.count; n++) {
      const pieces = m.at(n), far = survey(m, n, l.seen[n]), says = (from, what) => (bad++, console.log(`${file.split('/').at(-1)} ${W} stage ${n} ${from}: ${what}`));
      const spots = (from, s, whose, names) => names.forEach(({ tip, it }) => {
        looked++;
        if (!tip) return seen(it) && says(from, `no place for the line of ${it.p.id}`);
        const k = s.solid[Math.floor(tip[1] / CELL) * s.W + Math.floor(tip[0] / CELL)] - 1, ink = pieces.some((g, i) => inked(g) && whose[i]?.p === it.p); // an arrow or a dashed line has no dots of its own
        if (!ink && whose[k]?.p !== it.p && !(pieces[k]?.shape === 'fill' && pieces[k].home?.id === it.p.id)) says(from, `the spot of ${it.p.id} lies on ${whose[k]?.p.id ?? 'nothing'}`);
        const got = pressed(s, s.solid, whose, tip, REACH[hand], names)?.p.id;
        if (got !== it.p.id) says(from, `a press on the spot of ${it.p.id} means ${got ?? 'nothing'}`);
      });
      const seen = (it) => far.size[pieces.indexOf(it.g) + 1], by = (id) => far.whose.find((q) => q?.p.id === id);
      spots('from far', far.s, far.whose, l.names.filter((q) => q.tips[n]?.solid && by(q.id)).map((q) => ({ tip: q.tips[n].solid, it: by(q.id) })));
      for (const it of new Map(far.small.filter(Boolean).sort((a, b) => seen(a) - seen(b)).map((q) => [q.p.id, q])).values()) { // of several alike the one that shows most
        const name = it.p.name ?? it.p.small, about = it.p.about ?? '', rows = lines(about, 28), e = 0.07 * l.H;
        const wide = l.small ? W - 16 : Math.min(230, Math.max(90, about.length * 5, name.length * 11)), high = l.small ? 34 + (about.length > 38 ? 18 : 0) : 46 + rows.length * (about ? 18 : 0);
        const slip = l.small ? [8, l.H - 8 - high, W - 8, l.H - 8] : [12, l.H - 12 - high, 12 + wide, l.H - 12], back = [10, 10, 138, 42];
        const rooms = l.small ? [[e, e, W - e, slip[1] - e]] : [[Math.max(wide + 12, 138) + e, e, W - e, l.H - e], [e, 42, W - e, slip[1] - e]];
        const got = whole(nearby(m, n, it, stand(m, n, it, far, l.v, rooms), { view: l.v, slip, back, far, sizes: (p) => ({ wide: (p.name ?? p.small).length * 7.6 + 18, high: 25 }) }));
        spots(`near ${it.p.id}`, got.s, got.whose, [...got.names, { tip: got.tip, it }]);
      }
    }
  }
}
console.log(`${files.length} pictures, ${looked} spots, ${bad} wrong`);
process.exitCode = bad ? 1 : 0;
