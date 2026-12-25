import { readFileSync } from 'node:fs';
const W = '/tmp/claude-0/s/187930985799/scratchpad/wt/look-page';
const m = await import(`${W}/src/lesson/check.js`);
console.log(Object.keys(m));
const { arabicLesson } = await import('./arabic.mjs');
const T = JSON.parse(readFileSync('/tmp/claude-0/s/187930985799/scratchpad/whole/page/taught.json', 'utf8'));
for (const name of ['quicksort', 'python-basics', 'balisong-y2k']) {
  const c = T[name].result.structuredContent;
  const r = m.readLesson(arabicLesson(c.lesson), c.brief ?? c.research ?? c);
  console.log(name, JSON.stringify(r.problems), JSON.stringify(r.leftOut));
}
