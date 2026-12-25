// The very same lessons (0.5.0's own examples) through both versions, by turns.
import { start, bundle, middle } from './run.mjs';
import { example } from '../lib.mjs';
const id = 'r-000000000000000000000001';
const f = (l) => `${middle(l).toFixed(1).padStart(6)} (${Math.min(...l).toFixed(1)} to ${Math.max(...l).toFixed(1)})`.padEnd(24);
for (const name of ['python-basics', 'quicksort', 'balisong-y2k']) {
  const { research, lesson } = example('old', name);
  const got = { new: { cold: [], few: [], many: [] }, old: { cold: [], few: [], many: [] } };
  for (let round = 0; round < 5; round++) for (const which of round % 2 ? ['old', 'new'] : ['new', 'old']) {
    const w = await start(bundle(which), { seed: { [id]: research } });
    await w.measured('floor');
    const go = async () => { const r = await w.call('teach', { research: id, lesson }); if (r.refused) throw new Error(`${which}: ${r.text}`); return r.main; };
    got[which].cold.push(await go());
    const next = []; for (let k = 0; k < 24; k++) next.push(await go());
    got[which].few.push(middle(next.slice(1, 8))); got[which].many.push(middle(next.slice(14)));
    await w.stop();
  }
  for (const k of ['cold', 'few', 'many']) console.log(`${name.padEnd(14)} ${(JSON.stringify(lesson).length / 1000).toFixed(1)} kB  ${k.padEnd(5)} new ${f(got.new[k])} main ${f(got.old[k])} ${(middle(got.new[k]) / middle(got.old[k])).toFixed(1)}×`);
}
process.exit(0);
