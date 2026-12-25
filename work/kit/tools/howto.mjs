// node howto.mjs : what the how-to says is what the check does. Its numbers, its words and its example.
import { mended } from '../src/scene/author.js';
import { checkScene } from '../src/scene/check.js';
import { EXAMPLE, HOWTO } from '../src/scene/howto.js';
import { LIMITS as L } from '../src/scene/words.js';

const TEXT = HOWTO.slice(0, HOWTO.indexOf('Example: '));
const wrong = new Set();
const must = (ok, what) => ok || wrong.add(what);
const says = (what) => must(HOWTO.includes(what), `it doesn't say "${what}"`);

must(HOWTO.length < 5200, `it is ${HOWTO.length} letters long: under 5,200 is the bar`);
// The numbers.
says(`Name ${L.named[0]} to ${L.named[1]}`);
says(`1/${L.long} as long as the picture and 1/${L.thick} thick`);
says(`At most ${L.stages} stages, ${L.parts} parts, ${L.things} things with all copies, ${L.small} small, ${L.options[1]} options.`);
const pairs = [...HOWTO.match(/Letters: ([^.]*)\./)[1].matchAll(/([a-z][a-z, ]*?) (\d+)(?:,|$)/g)].flatMap(([, names, n]) => names.split(/, | and /).map((k) => [k.trim(), +n]));
for (const [k, n] of pairs) must((k === 'option' ? L.option : L[k]) === n, `it says ${n} letters for ${k}, the check ${L[k]}`);
for (const k of ['name', 'about', 'print', 'do', 'then', 'option', 'caption', 'q', 'simplified', 'because', 'say']) must(pairs.some(([q]) => q === k), `it doesn't say how long ${k} may be`);
// The words: what the check offers when it is asked for nonsense.
const nonsense = (part) => checkScene({ ...EXAMPLE, parts: [...EXAMPLE.parts, { id: 'odd', ...part }] }).problems.join(' ');
const offered = (text, start) => text.slice(text.indexOf(start) + start.length).split('.')[0].split(/, | or | and /).map((w) => w.trim());
const shapes = offered(nonsense({ shape: 'nonsense' }), 'shape: must be one of ');
must(shapes.length > 6, 'the check no longer lists the shapes');
for (const shape of shapes) {
  must(new RegExp(`\\b${shape} \\{`).test(HOWTO), `it doesn't say what a ${shape} is`);
  const fields = offered(nonsense({ shape, nonsense: 1 }), 'Here you can use ');
  must(fields.length > 5, `the check no longer lists the fields of a ${shape}`);
  // As "with: what it moves with", "deep?" or in "{ points, wide }": the word alone could be any word.
  for (const k of fields) must(new RegExp(`\\b${k}(:|\\?)|\\{[^{}]*\\b${k}\\b[^{}]*\\}|stands on, with ${k};`).test(TEXT), `it doesn't say what ${k} is`);
}
for (const tone of offered(nonsense({ shape: 'box', at: [0, 0], size: [1, 1], tone: 'nonsense' }), 'tone: must be one of ')) says(tone);
for (const side of offered(nonsense({ shape: 'box', at: [0, 0], size: [1, 1], hide: 'nonsense' }), 'the side it comes in from: ')) says(`"${side}"`);
// Its example, as it stands in the text, is drawn, and nothing is to be said of it.
const shown = HOWTO.slice(HOWTO.indexOf('Example: ') + 9);
const read = JSON.parse(shown.replace(/([{,])([a-z]+):/g, '$1"$2":'));
must(JSON.stringify(read) === JSON.stringify(EXAMPLE), 'the example in the text is not the one that is tested');
const { problems, notes, did } = mended(read);
must(!problems.length && !notes.length && !did.length, `its example: ${[...problems, ...notes, ...did].join(' ')}`);

console.log(wrong.size ? [...wrong].map((w) => `WRONG: ${w}`).join('\n') : `the how-to says what the check does; ${HOWTO.length} letters`);
process.exitCode = wrong.size ? 1 : 0;
