// Round 2 of the zipper lesson: what the reply asked for (shorter, three sentences said again)
import { readFileSync, writeFileSync } from 'node:fs';
const x = JSON.parse(readFileSync('lessons/a-lesson-1.json', 'utf8')); const b = Object.fromEntries(x.lesson.blocks.map((k) => [k.id, k]));
b.guess.questions[0].because = 'Each closed tooth sits in the one next to it. So the teeth hold each other, and the slider does not have to help.';
b.worn.text = 'Here you look into the slider from below. Its two plates press on the teeth from the front and the back. With years of use the plates spread, like a clothes peg gone weak. The slider still runs up. But it no longer presses every tooth onto its bump, so the row opens again behind it.';
b.check.questions = [b.check.questions[0], b.check.questions[2]]; b.check.summary = 'Two questions on teeth and slider';
b.goal.problems = [b.goal.problems[0]]; b.goal.title = 'A tent door that will not stay shut'; b.goal.problems[0].solution[2] = 'Its plates have spread. Squeeze them closer again with pliers, a little at a time.';
writeFileSync('lessons/a-lesson-2.json', JSON.stringify(x, null, 1)); console.log(JSON.stringify(x).length);
