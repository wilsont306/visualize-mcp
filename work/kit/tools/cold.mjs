// node cold.mjs <file> [words] : processor time in a fresh process.
// Whole: the first check, a warm one, then the author's small picture. words: only the words and numbers, then what the parts were understood as.
import { readFileSync } from 'node:fs';
import { understood } from '../src/scene/author.js';
import { checkScene } from '../src/scene/check.js';
import { model } from '../src/scene/model.js';
import { png, thumb } from '../src/scene/thumb.js';

const [file, only] = process.argv.slice(2);
const s = JSON.parse(readFileSync(file));
const cpu = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };
const timed = (f) => { const t = cpu(), r = f(); return [cpu() - t, r]; };
const name = file.split('/').at(-1);
if (only) {
  const [first, r] = timed(() => checkScene(s, { wordsOnly: true }));
  const [said] = timed(() => understood(model(s)));
  console.log(name, 'words and numbers: first', first.toFixed(1), '| understood', said.toFixed(1), 'ms |', r.problems.length, 'problems');
} else {
  const [first, r] = timed(() => checkScene(s));
  for (let i = 0; i < 20; i++) checkScene(s);
  const [warm] = timed(() => checkScene(s));
  const t = cpu(), p = await png(thumb(model(s)));
  console.log(name, 'first', first.toFixed(0), 'warm', warm.toFixed(0), '| picture', (cpu() - t).toFixed(0), 'ms,', (p.length / 1024).toFixed(0), 'kB | understood', understood(r.m).join('\n').length, 'letters');
}
