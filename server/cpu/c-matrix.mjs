// node c-matrix.mjs <old|new> [name filter]: the processor time of each call: in an isolate that has served nothing yet
// (cold, middle of 5), after a few (calls 3 to 9), and after many (calls 31 to 40).
import { writeFileSync } from 'node:fs';
import { start, bundle, middle } from './run.mjs';
import { cases } from './cases.mjs';
const [which, filter = '', file = bundle(which)] = process.argv.slice(2);
const { seed, list } = await cases(which);
const out = [];
for (const c of list.filter((x) => x.name.includes(filter))) {
  const cold = [];
  let last;
  for (let i = 0; i < 5; i++) {
    const w = await start(file, { seed });
    await w.measured('floor');
    cold.push(await w.measured(c.method, c.params));
    if (i === 4) {
      const next = [];
      for (let k = 0; k < 39; k++) next.push(await w.measured(c.method, c.params));
      last = next;
    }
    await w.stop();
  }
  const r = last.at(-1).message?.result;
  const refused = !r || r.isError;
  const row = { name: c.name, sent: last[0].sent, got: last[0].got, cold: middle(cold.map((x) => x.main)), coldAll: middle(cold.map((x) => x.all)), few: middle(last.slice(1, 8).map((x) => x.main)), many: middle(last.slice(29).map((x) => x.main)), fewAll: middle(last.slice(1, 8).map((x) => x.all)), refused };
  out.push(row);
  console.log(`${which} ${row.name.padEnd(36)} sent ${(row.sent / 1000).toFixed(1).padStart(7)} kB  cold ${row.cold.toFixed(1).padStart(6)} (all threads ${row.coldAll.toFixed(1)})  few ${row.few.toFixed(1).padStart(6)} (${row.fewAll.toFixed(1)})  many ${row.many.toFixed(1).padStart(6)} ${refused ? 'REFUSED ' + JSON.stringify(last.at(-1).message).slice(0, 300) : ''}`);
}
writeFileSync(`/tmp/claude-0/s/187930985799/scratchpad/whole/server/cpu/matrix-${which}${filter ? '-' + filter.replace(/\W+/g, '_') : ''}.json`, JSON.stringify(out, null, 1));
