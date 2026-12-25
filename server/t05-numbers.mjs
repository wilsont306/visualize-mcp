import * as N from './new/src/page/answers.js';
// The released page reads a number in one line of src/page/lesson.js: that line, as it stands there.
import { readFileSync } from 'node:fs';
const line = readFileSync(new URL('./old/src/page/lesson.js', import.meta.url), 'utf8').match(/const x = (Number\(typed\.replace[^;]+);/)[1];
console.log('main:', line);
const O = { readNumber: new Function('typed', `return ${line}`) };
const show = (list, f, name) => { console.log(`-- ${name}`); for (const [t, want] of list) { const n = f(N, t), o = O.readNumber ? f(O, t) : '-'; console.log(`${JSON.stringify(t).padEnd(22)} want ${String(want).padEnd(8)} new ${String(n).padEnd(8)} old ${String(o).padEnd(8)} ${n === want ? '' : '  <<<<'}`); } };
show([['0,125', 0.125], ['0,5', 0.5], ['-0,375', -0.375], ['0,250 kg', 0.25], ['1,000', 1000], ['1,000,000', 1e6], ['1 000', 1000], ['1\u202f000', 1000], ['1\u00a0000', 1000], ['12 500', 12500], ["1'000", 1000], ['1.000,5', 1000.5], ['1.000.000', 1e6], ['3,14', 3.14], ['3,141', 3.141], ['1,234.5', 1234.5], ['50%', 50], ['2.5 kg', 2.5], ['$5', 5], ['€ 5,50', 5.5], ['5e3', 5000], ['5*10^3', 5000], ['5×10³', 5000], ['1/2', 0.5], ['½', 0.5], ['−5', -5], ['- 5', -5], ['–5', -5], ['+5', 5], ['x = 5', 5], ['about 5', 5], ['.5', 0.5], ['5.', 5], ['٥', 5], ['۵', 5], ['５', 5], ['2 h 30 min', 2.5], ['10 to 12', 10], ['CO2 5', 5], ['2,5 cm²', 2.5], ['12 cm3', 12], ['', NaN]], (M, t) => M.readNumber(t), 'readNumber');
