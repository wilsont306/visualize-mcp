// letters.mjs <picture.json> [from] [to] [step]: at which widths a part that is there loses its name, at which step
import { readFileSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const { layout, frame, letters } = await import(`${root}/src/scene/names.js`); const { model, present } = await import(`${root}/src/scene/model.js`);
const p = JSON.parse(readFileSync(process.argv[2])); const [a = 230, b = 480, c = 1] = process.argv.slice(3).map(Number);
const measure = (name) => ({ wide: name.length * 8, lines: name.length > 13 && name.includes(' ') ? 2 : 1 });
const m = model(p); const by = letters(m); const lost = {}; const nodot = {};
for (let W = a; W <= b; W += c) { const l = layout(m, W, measure);
  for (let n = 0; n <= m.count; n++) { const there = new Set(m.at(n).filter(present).map((g) => g.id));
    for (const [id, x] of by) if (there.has(id)) { const t = l.names.find((q) => q.id === id)?.tips[n];
      if (!t?.page) (lost[`${x} ${id} step ${n}`] ??= []).push(W); else if (t.page[4] !== undefined) (nodot[`${x} ${id} step ${n}`] ??= []).push(W); } } }
console.log('LOST', lost, 'ENDS BESIDE', process.env.D ? nodot : Object.keys(nodot).length);
