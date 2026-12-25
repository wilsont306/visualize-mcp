// node stretch.mjs <files> : the whole check in pieces, each file in its first and its third go: how many pieces, all together, the longest one. In milliseconds.
import { readFileSync } from 'node:fs';
import { checking } from '../src/scene/check.js';
for (const file of process.argv.slice(2)) {
  const s = JSON.parse(readFileSync(file)), out = [];
  for (let go = 0; go < 3; go++) {
    const it = checking(s);
    let n = 0, most = 0, all = 0;
    for (let done = false; !done; n++) { const t = performance.now(); done = it.next().done; const ms = performance.now() - t; most = Math.max(most, ms); all += ms; }
    out.push(`${n} pieces, ${all.toFixed(0)} in all, longest ${most.toFixed(0)}`);
  }
  console.log(file.split('/').at(-1).padEnd(18), 'first:', out[0], '| third:', out[2]);
}
