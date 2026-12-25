import { readFileSync, writeFileSync } from 'node:fs';
const x = JSON.parse(readFileSync('lessons/a-lesson-2.json', 'utf8')); const b = Object.fromEntries(x.lesson.blocks.map((k) => [k.id, k]));
b.check.questions = [b.check.questions[0]]; b.check.summary = 'One question on teeth and slider';
b.check.questions[0].again.options = ['They stay closed, held by each other', 'They fall open slowly, from the top down', 'They spring open, all of them at once'];
const g = b.goal.problems[0];
g.options = ['Squeeze the two plates of the slider closer', 'Bend the teeth so that they lean up more', 'Rub soap on the teeth so that they run better'];
g.again.options = ['Good idea: the slider has spread and presses too little', 'Squeeze it hard, so that it reaches right over the gap', 'No use: a slider can not lock teeth that are gone'];
writeFileSync('lessons/a-lesson-3.json', JSON.stringify(x, null, 1)); console.log(JSON.stringify(x).length);
