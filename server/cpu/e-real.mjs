// The processor time of teach for real lessons that a model wrote (new version).
import { start, bundle, middle } from './run.mjs';
import { real } from '../t04-real.mjs';
const seed = {}; const list = [];
real.forEach(([name, brief, lesson], i) => { const id = `r-${String(i + 1).padStart(24, '0')}`; seed[id] = brief.research ?? brief; list.push([name, { research: id, lesson: lesson.lesson ?? lesson }]); });
for (const [name, args] of list) {
  const cold = []; let warm, text, refused;
  for (let i = 0; i < 3; i++) {
    const w = await start(bundle('new'), { seed });
    await w.measured('floor');
    const first = await w.call('teach', args);
    cold.push(first.main); refused = first.refused; text = first.text;
    if (i === 2) { const next = []; for (let k = 0; k < 12; k++) next.push((await w.call('teach', args)).main); warm = middle(next.slice(1)); }
    await w.stop();
  }
  console.log(`${name.padEnd(14)} ${(JSON.stringify(args.lesson).length / 1000).toFixed(1).padStart(5)} kB  cold ${middle(cold).toFixed(1).padStart(5)}  warm ${warm.toFixed(1).padStart(5)} ${refused ? 'REFUSED ' + text.slice(0, 200) : ''}`);
}
