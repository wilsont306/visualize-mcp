import { start, middle } from '../run.mjs';
import { example } from '../../lib.mjs';
import { big } from '../../big.mjs';
const file = new URL('./bundle.js', import.meta.url).pathname;
const usual = example('new', process.argv[2] ?? 'python-basics');
const b = await big('new', { script: 'en' });
const sets = { usual: { lesson: usual.lesson, brief: usual.research }, largest: { lesson: b.lesson, brief: b.research(false) } };
for (const [name, given] of Object.entries(sets)) {
  console.log(`-- ${name}`);
  for (const part of ['nothing', 'zod', 'clean', 'check', 'time', 'notes', 'plain', 'briefZod', 'briefCheck', 'hashOne', 'hashBoth']) {
    if (name === 'largest' && part.startsWith('hash')) continue;
    const cold = [];
    let few, many;
    for (let i = 0; i < 3; i++) {
      const w = await start(file);
      await w.measured('floor');
      cold.push((await w.measured(part, { part, ...given })).main);
      if (i === 2) { const next = []; for (let k = 0; k < 39; k++) next.push((await w.measured(part, { part, ...given })).main); few = middle(next.slice(1, 8)); many = middle(next.slice(29)); }
      await w.stop();
    }
    console.log(`${part.padEnd(11)} cold ${middle(cold).toFixed(1).padStart(6)}  few ${few.toFixed(1).padStart(6)}  many ${many.toFixed(1).padStart(6)}`);
  }
}
