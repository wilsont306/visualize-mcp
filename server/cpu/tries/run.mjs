import { start, bundle, middle } from '../run.mjs';
import { cases } from '../cases.mjs';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/server';
const { seed, list } = await cases('new');
for (const [name, file] of [['as built', bundle('new')], ['no plain-words check', `${W}/cpu/tries/noplain.js`], ['addresses ready', `${W}/cpu/tries/hash.js`], ['addresses ready, stems once', `${W}/cpu/tries/both.js`]]) {
  for (const c of list.filter((x) => ['tools/list', 'teach, quicksort', 'teach, python-basics'].includes(x.name))) {
    const cold = []; let last;
    for (let i = 0; i < 5; i++) {
      const w = await start(file, { seed });
      await w.measured('floor');
      cold.push((await w.measured(c.method, c.params)).main);
      if (i === 4) { last = []; for (let k = 0; k < 24; k++) last.push((await w.measured(c.method, c.params)).main); }
      await w.stop();
    }
    console.log(`${name.padEnd(30)} ${c.name.padEnd(22)} cold ${middle(cold).toFixed(1).padStart(5)}  warm ${middle(last.slice(1, 9)).toFixed(1).padStart(5)}  after 20 ${middle(last.slice(15)).toFixed(1).padStart(5)}`);
  }
}
