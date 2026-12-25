import { readFileSync, writeFileSync } from 'node:fs';
const x = JSON.parse(readFileSync('lessons/c-lesson-1.json', 'utf8')); const q = x.lesson.blocks[2].questions[0];
q.because = 'A p-value starts from "the food does nothing". Then it says how often chance alone gives a gap at least this big.';
q.options = ['The chance that the food does nothing at all is 3 in 100.', 'The food has a big effect, because 0.03 is such a small number.', 'If the food did nothing, chance would give such a gap 3 times in 100.'];
q.again.options = ['If the shoe did nothing, chance would give such a gap 40 times in 100.', 'The chance that the shoe does nothing for a runner is 40 in 100.', 'The shoe does nothing for a runner, because 0.40 is a big number.'];
writeFileSync('lessons/c-lesson-2.json', JSON.stringify(x, null, 1)); console.log(JSON.stringify(x).length);
