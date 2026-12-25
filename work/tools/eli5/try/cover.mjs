import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { everyday } from './plain.js';
const files = process.argv.slice(2);
const n = new Map();
let total = 0, un = 0;
for (const f of files) {
  const t = readFileSync(f, 'utf8').replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, ' ').replace(/https?:\S+/g, ' ').replace(/\/[\w./-]+/g, ' ');
  for (const m of t.matchAll(/(?<![\p{L}\d_.\/-])\p{Ll}[\p{L}]+(?:[’']\p{L}+)?(?![\w./(-]*[/_(])/gu)) {
    const w = m[0].replace(/[’'](s|re|ll|ve|d|m|t)$/, '');
    total++;
    if (everyday(w)) continue;
    un++;
    n.set(w, (n.get(w) ?? 0) + 1);
  }
}
console.log(total, un, n.size);
console.log([...n].filter(([, c]) => c >= Number(process.env.MIN ?? 2)).sort((a, b) => b[1] - a[1]).map(([w, c]) => `${w} ${c}`).join(', '));
