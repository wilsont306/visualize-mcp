// A small lesson round three of the pictures in docs/examples/scenes, for the host and as a page of its own.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const HERE = '/tmp/claude-0/s/187930985799/scratchpad/whole/student';
const REPO = '/tmp/claude-0/s/187930985799/scratchpad/wt/look-page';
const { buildLesson } = await import(join(REPO, 'src/page.js'));
const base = JSON.parse(readFileSync(join(HERE, 'data/quicksort.json'), 'utf8'));
const pic = (n) => JSON.parse(readFileSync(join(REPO, `docs/examples/scenes/${n}.json`), 'utf8'));
const lesson = {
  topic: 'Things cut open', goal: 'Say what happens inside a lock, a leaf cell, a loudspeaker and a Roman bath.', level: 'beginner',
  keyPoints: ['One pin across the edge is enough to block a lock.', 'Salt water pulls water out of a cell.'],
  blocks: [
    { id: 'intro', type: 'note', title: 'Look inside', summary: 'What a cut through a thing shows.', text: 'Cut an apple in half and you see the core. A book does the same with a lock or a cell: it cuts the thing and draws the flat face.', sources: [1] },
    { id: 'lock', type: 'scene', title: 'What the key does', summary: 'Guess before you push it in.', picture: pic('lock'), sources: [1] },
    { id: 'cell', type: 'scene', title: 'A leaf in salt water', summary: 'Which part gives way?', picture: pic('plant-cell'), sources: [1, 2] },
    { id: 'speaker', type: 'scene', title: 'What makes the sound', summary: 'Two bars, or something else?', picture: pic('speaker'), sources: [1] },
    { id: 'bath', type: 'scene', title: 'Under the floor', summary: 'How the Romans kept warm feet.', picture: pic('roman-bath'), sources: [1] },
    { id: 'cone', type: 'scene', title: 'The cone and the can', summary: 'How often do you pour?', picture: pic('cone'), sources: [1] },
    { id: 'geyser', type: 'scene', title: 'Why it blows', summary: 'Water hotter than a kettle.', picture: pic('geyser'), sources: [1] },
  ],
};
const { brief } = base.result.structuredContent;
writeFileSync(join(HERE, 'data/scene.json'), JSON.stringify({ args: { ...base.args, lesson }, result: { ...base.result, structuredContent: { ...base.result.structuredContent, lesson } } }));
writeFileSync(join(HERE, 'data/scene.html'), await buildLesson({ brief, lesson }));
console.log('ok');
