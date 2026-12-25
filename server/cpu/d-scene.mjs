// A lesson with a 3D picture: through teach as it is (the schema refuses it), and what checking one costs by itself.
import { readFileSync, readdirSync } from 'node:fs';
import { start, bundle, middle } from './run.mjs';
import { example } from '../lib.mjs';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/server';
const { research, lesson } = example('new', 'quicksort');
const id = 'r-000000000000000000000001';
for (const f of readdirSync(`${W}/new/docs/examples/scenes`)) {
  const picture = JSON.parse(readFileSync(`${W}/new/docs/examples/scenes/${f}`, 'utf8'));
  const l = { ...lesson, blocks: [...lesson.blocks.slice(0, 5), { type: 'scene', id: 'picture', title: 'Cut open', picture: picture.picture ?? picture }] };
  const cold = [];
  let few, said;
  for (let i = 0; i < 3; i++) {
    const w = await start(bundle('new'), { seed: { [id]: research } });
    await w.measured('floor');
    const one = await w.call('teach', { research: id, lesson: l });
    cold.push(one.main);
    said = one.text;
    if (i === 2) { const next = []; for (let k = 0; k < 9; k++) next.push((await w.call('teach', { research: id, lesson: l })).main); few = middle(next.slice(1)); }
    await w.stop();
  }
  const alone = { cold: [], few: 0 };
  for (let i = 0; i < 3; i++) {
    const w = await start(`${W}/cpu/parts/bundle.js`);
    await w.measured('floor');
    const given = { part: 'check', brief: research, lesson: { ...l, blocks: [l.blocks.at(-1)] } };
    alone.cold.push((await w.measured('check', given)).main);
    if (i === 2) { const next = []; let r; for (let k = 0; k < 9; k++) { r = await w.measured('check', given); next.push(r.main); } alone.few = middle(next.slice(1)); alone.problems = r.message.result.said; }
    await w.stop();
  }
  console.log(`${f.padEnd(18)} ${(JSON.stringify(l).length / 1000).toFixed(1)} kB  teach: cold ${middle(cold).toFixed(1)}, warm ${few.toFixed(1)}: ${said.slice(0, 170)}…\n${' '.repeat(18)} checkLesson on the scene alone: cold ${middle(alone.cold).toFixed(1)}, warm ${alone.few.toFixed(1)} (${alone.problems} problems)`);
}
