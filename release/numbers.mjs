// Right answers to a number problem in the ways students write them: what each version of the page reads.
import { readNumber } from './tree-new/src/page/answers.js';
const old = (typed) => Number(typed.replace(/,/g, '').match(/-?\d*\.?\d+(?:e-?\d+)?/i)?.[0]);
const rows = [['1/2', 0.5], ['3/4', 0.75], ['1 1/2', 1.5], ['50%', 0.5], ['1 000', 1000], ['12 500', 12500], ['10^3', 1000], ['3 x 10^5', 300000], ['3×10⁵', 300000], ['1.5e3', 1500], ['2,5', 2.5], ['1,000', 1000], ['.5', 0.5], ['$12', 12], ['−4', -4], ['x = 7', 7], ['15 comparisons', 15]];
for (const [t, a] of rows) console.log(`${JSON.stringify(t).padEnd(18)} meant ${String(a).padEnd(7)} new reads ${String(readNumber(t)).padEnd(8)} ${readNumber(t) === a ? 'right' : 'WRONG'}   0.5.0 reads ${String(old(t)).padEnd(8)} ${old(t) === a ? 'right' : 'WRONG'}`);
