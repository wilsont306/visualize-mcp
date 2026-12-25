// node check.mjs <file or folder> ... : what the check says of each picture, and how long it takes
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { understood } from '../src/scene/author.js';
import { checkScene } from '../src/scene/check.js';
let good = 0, all = 0; const ms = [];
for (const a of process.argv.slice(2)) for (const f of statSync(a).isDirectory() ? readdirSync(a).filter((f) => f.endsWith('.json')).sort().map((f) => `${a}/${f}`) : [a]) {
  const s = JSON.parse(readFileSync(f)), t = process.cpuUsage().user; let r; all++;
  try { r = checkScene(s); if (r.m) understood(r.m); } catch (e) { console.log(`${f.split('/').at(-1)}: CRASH ${e.stack.split('\n').slice(0, 3).join(' | ')}`); continue; }
  ms.push((process.cpuUsage().user - t) / 1000); if (!r.problems.length) good++;
  console.log(`${f.split('/').at(-1)}: ${r.problems.length ? '' : 'good'} (${ms.at(-1).toFixed(0)} ms)`); for (const p of r.problems) console.log('   -', p); for (const p of r.notes) console.log('   note:', p);
}
console.log(`${good} of ${all} good; ${Math.min(...ms).toFixed(0)} to ${Math.max(...ms).toFixed(0)} ms, first ${ms[0].toFixed(0)}`);
