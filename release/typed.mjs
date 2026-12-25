// Typed answers: what each version of the page takes as right.
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/release';
import { readFileSync } from 'node:fs';
const now = await import(`${W}/tree-new/src/page/answers.js`);
console.log('exports', Object.keys(now).join(', '));
const src = readFileSync(`${W}/tree-old/src/page/lesson.js`, 'utf8');
const i = src.search(/accept\b.*(some|includes)/); console.log('0.5.0:', src.slice(Math.max(0, i - 500), i + 400));
