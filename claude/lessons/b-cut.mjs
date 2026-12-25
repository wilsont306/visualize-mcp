import { readFileSync, writeFileSync } from 'node:fs';
const x = JSON.parse(readFileSync('lessons/b-lesson-1.json', 'utf8')); const b = Object.fromEntries(x.lesson.blocks.map((k) => [k.id, k]));
x.lesson.image.caption = 'Red onion under a microscope, after a bath in salt water';
b.membrane.text = 'A membrane is like a kitchen sieve: water gets through, big things stay behind. Books call it partially permeable. Your notes say that water goes to the side with less dissolved, but it is the other way round. On the sugar side less of the water is free, so less of it finds the way back. This move of the water is osmosis.';
b.percent.text = 'Weigh a potato stick before and after its bath. The change is after minus before. A big stick changes more than a small one. So share the change by the weight before, and take it times 100.\n\nPercentage change = (after - before) / before x 100. A plus says that water went in. A minus says that water went out.';
b.check.questions = [b.check.questions[0]]; b.check.title = 'Cells in two glasses'; b.check.summary = 'One question on the table';
b.work.problems = [b.work.problems[0]];
writeFileSync('lessons/b-lesson-2.json', JSON.stringify(x, null, 1)); console.log(JSON.stringify(x).length);
