import { readFileSync, writeFileSync } from 'node:fs';
const read = (f) => readFileSync(f, 'utf8').split(/\s+/).filter(Boolean);
const drop = new Set(read('terms.txt'));
const all = [...new Set([...read('words.txt'), ...read('words2.txt'), ...read('words3.txt')])].filter((w) => !drop.has(w) && /^[a-z]+$/.test(w)).sort();
writeFileSync('all.txt', all.join('\n'));
console.log('all', all.length, all.join(' ').length);
