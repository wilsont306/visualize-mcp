// Every accepted answer in the 17 lessons a model wrote and in the examples: which hold a character no keyboard has.
import { real } from './t04-real.mjs';
import { readdirSync, readFileSync } from 'node:fs';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/server';
const all = real.map(([name, , lesson]) => [name, lesson.lesson ?? lesson]);
for (const f of readdirSync(`${W}/new/docs/examples`)) if (f.endsWith('.json')) all.push([`example ${f}`, JSON.parse(readFileSync(`${W}/new/docs/examples/${f}`, 'utf8')).lesson]);
let n = 0;
for (const [name, l] of all) for (const b of l?.blocks ?? []) for (const q of b.problems ?? []) for (const [w, x] of [['', q], [' again', q.again]]) if (x?.accept) { n++; const odd = x.accept.some((a) => /[^\x20-\x7e]/.test(a)); console.log(`${name.slice(0, 30).padEnd(30)} ${b.id}${w} ${odd ? 'ODD ' : ''}${JSON.stringify(x.accept)}`); }
console.log(n, 'typed answers in', all.length, 'lessons');
process.exit(0);
