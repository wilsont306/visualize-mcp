import { ALGORITHMS, trace, freshArray, practiceProblem, PRACTICE } from '/home/user/work/wt/small/src/engines/algorithms.js';
const rand = () => 0.42;
let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
const words = (t) => (String(t).match(/\S+/g) ?? []).length;
for (const a of Object.keys(ALGORITHMS)) {
  for (const n of [5, 8, 12]) {
    const runs = Array.from({ length: 40 }, () => trace(a, freshArray(n, r)).steps);
    const mean = runs.reduce((t, x) => t + x.length, 0) / runs.length;
    const w = runs.flat().reduce((t, x) => t + words(x.note), 0) / runs.flat().length;
    console.log(a.padEnd(10), n, 'moves', mean.toFixed(1), 'words a note', w.toFixed(1), 'pseudo', words(ALGORITHMS[a].pseudo?.join(' ') ?? ''));
  }
  for (const kind of PRACTICE[a]) { const p = practiceProblem(a, r, { kind }); console.log('   ', kind, words(p.q), 'q words;', words(p.why), 'why;', words(p.hint), 'hint;', p.solution.length, 'lines:', p.q); }
}
console.log(trace('merge', [6,3,9,4,7,1,8,2]).steps.length, trace('quick', [38,81,22,48,13,69,93,14]).steps.length);
console.log(trace('quick', [38,81,22,48,13,69,93,14]).steps.slice(0, 12).map((x) => x.note).join('\n'));
