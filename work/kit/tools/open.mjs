// node open.mjs : what the tool tells an author about each space: into what it is open, and what a stage opens or shuts; and about each
// arrow: from what to what it runs.
import { arrows, mended, opened, understood } from '../src/scene/author.js';
const box = (id, at, size, more = {}) => ({ id, shape: 'box', at, size, ...more });
const hole = (id, at, size, more = {}) => box(id, at, size, { empty: true, in: 'rock', ...more });
const rock = box('rock', [0, 0], [20, 10], { name: 'Rock' });
const scene = (parts, change) => ({ id: 'x', caption: 'Something cut open.', guess: { q: 'What is {rock}?', options: ['This', 'That'], answer: 0, because: 'So it is.', ...(change && { after: 1 }) }, parts: [rock, box('hut', [-8, 6], [2, 2], { name: 'Hut' }), ...parts], ...(change && { stages: [{ do: 'Go', then: 'It goes', change }] }) });

// name: [the parts, the space, what is said of it, a stage's change, what is said then]
const cases = {
  'a cave': [[hole('cave', [0, 0], [6, 4])], 'cave', 'closed all round'],
  'a well': [[hole('well', [0, 2], [2, 6])], 'well', 'opens above'],
  'a well that ends below the ground': [[hole('well', [0, 1], [2, 7.6])], 'well', 'closed all round'],
  'a way in from the side': [[hole('cave', [0, 0], [6, 4]), hole('way', [-6.5, 0], [7, 2])], 'way', 'opens into cave, to the left'],
  'the cave behind it': [[hole('cave', [0, 0], [6, 4]), hole('way', [-6.5, 0], [7, 2])], 'cave', 'opens into way'],
  'a thin wall between them': [[hole('cave', [0, 0], [6, 4]), hole('way', [-6.75, 0], [6.5, 2])], 'way', 'opens to the left'],
  'a slanting crack that ends just at the surface': [[hole('cave', [0, 0], [6, 4]), { id: 'crack', shape: 'pipe', points: [[-6, 5], [-1, 1.5]], wide: 0.8, in: 'rock', empty: true }], 'crack', 'opens into cave, above'],
  'and one that ends below it': [[hole('cave', [0, 0], [6, 4]), { id: 'crack', shape: 'pipe', points: [[-6, 4.3], [-1, 1.5]], wide: 0.8, in: 'rock', empty: true }], 'crack', 'opens into cave'],
  'one that ends at the wall of a cave': [[hole('cave', [0, 0], [6, 4]), { id: 'crack', shape: 'pipe', points: [[-6, 7], [-1, 2]], wide: 0.8, in: 'rock', empty: true }], 'crack', 'opens into cave, above'],
  'a slope': [[box('hill', [0, 5.5], [1, 1]), { id: 'side', shape: 'path', points: [[2, 5], [10, 5], [10, 9]] }, hole('shaft', [8, 5], [1, 8], { in: ['rock', 'side'] })], 'shaft', 'opens above'],
  'a tunnel through all of it': [[hole('tunnel', [0, 0], [20, 2])], 'tunnel', 'opens to the left, to the right'],
  'four shafts, one of them long enough': [[hole('tunnel', [0, -2], [16, 2]), hole('shaft', [-6, 2], [1, 6], { size: [1, [6, 5, 5, 5]], row: { n: 4, step: 4 } })], 'shaft', 'opens 1 of 4 into tunnel, 1 of 4 above'],
  'a cork': [[hole('well', [0, 2], [2, 6]), box('cork', [0, 4.5], [2, 1], { in: 'well', tone: 'red' })], 'well', 'closed all round', { cork: { at: [0, 8] } }, 'well now opens above'],
  'a door that shuts': [[hole('cave', [0, 0], [6, 4]), hole('way', [-6.5, 0], [7, 2]), box('door', [-4, 7], [1, 2.4], { in: 'way', tone: 'red' })], 'way', 'opens into cave, to the left', { door: { at: [-3, 0] } }, 'cave is now closed all round'],
  'water stands for its space': [[hole('cave', [0, 0], [6, 4]), { id: 'water', shape: 'fill', in: 'cave', level: 1, tone: 'blue' }, hole('way', [-6.5, 0], [7, 2])], 'way', 'opens into cave, to the left'],
};
let good = 0;
for (const [name, [parts, id, words, change, then]] of Object.entries(cases)) {
  const { m, problems } = mended(scene(parts, change));
  const line = m && understood(m).find((l) => l.startsWith(`${id}:`));
  const said = m && opened(m).slice(1).flat();
  if (!problems.length && line?.includes(`, ${words}`) && (words.startsWith('closed') || line.split(words)[1].match(/^(,|$)/)) && (!then || said.includes(then))) good++;
  else console.log('WRONG:', name, '|', line ?? '', '|', (said ?? []).join('; '), '|', problems.join(' '));
}
// A ring drawn on one side only is a roller: the author has to read that somewhere.
const eye = [{ id: 'eye', name: 'Eye', shape: 'box', at: [0, 0], size: [8, 9], round: 'lying' }, { id: 'room', shape: 'box', at: [0, 0], size: [7, 8], in: 'eye', empty: true }];
for (const [name, y, said] of [['an iris drawn on one side', 2, true], ['one in the middle', 0, false]]) {
  const { m } = mended({ ...scene([]), guess: { q: 'What is {eye}?', options: ['This', 'That'], answer: 0, because: 'So it is.' }, parts: [...eye, { id: 'iris', name: 'Iris', shape: 'box', at: [-2, y], size: [1, 2], round: 'lying', in: 'room', tone: 'green' }] });
  cases[name] = 1;
  if (understood(m).some((l) => l.includes('about its own middle line (y = 2) and not that of room')) === said) good++;
  else console.log('WRONG:', name);
}
// The arrows, on the page and after a stage.
const dig = [hole('cave', [0, 0], [6, 4]), hole('way', [-6.5, 0], [7, 2])];
const ways = { through: [[[-9, 0], [0, 0]], 'runs from way to cave'], short: [[[-13, 0], [-10.3, 0]], 'runs from the air to just before way'], within: [[[-2, 0], [2, 0]], 'stays in cave'], out: [[[0, 3], [0, 9]], 'runs from rock to the air'] };
for (const [id, [points, said]] of Object.entries(ways)) {
  const { m } = mended(scene([...dig, { id, shape: 'arrow', points }], { hut: { at: [-8, 7] } }));
  cases[id] = 1;
  if (arrows(m).every((l) => l.join() === `${id} ${said}`)) good++;
  else console.log('WRONG:', id, '|', arrows(m).flat().join('; '));
}
console.log(good, 'of', Object.keys(cases).length, 'said as expected');
process.exitCode = good === Object.keys(cases).length ? 0 : 1;
