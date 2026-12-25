// Writes src/lesson/everyday.js: the everyday words, without those the rules in plain.js make from others.
import { readFileSync, writeFileSync } from 'node:fs';
const W = '/home/user/work/wt/eli5';
const all = readFileSync('all.txt', 'utf8').split(/\s+/).filter(Boolean);
writeFileSync(`${W}/src/lesson/everyday.js`, `export const EVERYDAY = new Set(${JSON.stringify(all)});\n`);
const { EVERYDAY } = await import(`${W}/src/lesson/everyday.js`);
const { everyday } = await import(`${W}/src/lesson/plain.js`);
const dropped = [];
for (const w of [...all].sort((a, b) => b.length - a.length || (a < b ? 1 : -1))) {
  if (w.length < 3) continue; // go, do: goes and doing are made from them
  EVERYDAY.delete(w);
  if (everyday(w)) dropped.push(w);
  else EVERYDAY.add(w);
}
let back = 0;
for (const w of all) if (!everyday(w)) { EVERYDAY.add(w); back++; }
const kept = [...EVERYDAY].sort();
const lines = [];
let line = ' ';
for (const w of kept) { if (line.length + w.length + 1 > 120) { lines.push(line); line = ' '; } line += ` ${w}`; }
lines.push(line);
writeFileSync(`${W}/src/lesson/everyday.js`, `// The English words nobody has to look up: those of a bright five-year-old and of a grandmother. A word that some course
// teaches as a term of its own is left out, however common it is (cell, atom, function, index). Words made from these
// (their plurals, moved, mover, unmoved, halfway) are left out too: everyday, in plain.js, makes them. Words of one or two
// letters count as everyday; those here are the ones others are made from (goes, doing).
export const EVERYDAY = new Set(
  \`
${lines.join('\n')}
\`.trim().split(/\\s+/),
);
`);
console.log('kept', kept.length, 'dropped', dropped.length, 'back', back);
