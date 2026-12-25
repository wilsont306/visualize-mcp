import { readFileSync, writeFileSync } from 'node:fs';
const c = JSON.parse(readFileSync('lessons/c-lesson-2.json', 'utf8')); const main = JSON.parse(readFileSync('lessons/x-c-lesson-main.json', 'utf8'));
// 1. three number problems, for what a student types as a fraction or with a space after the minus
writeFileSync('lessons/x-fractions.json', JSON.stringify({ research: c.research, title: 'typed numbers', sources: [1], problems: [
  { kind: 'number', q: 'A bag holds 1 red and 2 blue marbles. You take one without looking. What is the probability that it is red?', answer: 0.333, tolerance: 0.01, solution: ['One of the three marbles is red.', '1 / 3 = 0.333.'] },
  { kind: 'number', q: 'A path climbs 4 m for every 2 m forward. What is its slope?', answer: 2, tolerance: 0.01, wrong: [{ answer: 0.5, why: 'That is forward over up. A slope is up over forward.' }], solution: ['Slope is up over forward.', '4 / 2 = 2.'] },
  { kind: 'number', q: 'It is -3 degrees and gets 5 degrees colder. What does the thermometer show?', answer: -8, tolerance: 0, unit: 'degrees', solution: ['-3 - 5 = -8.'] },
] }, null, 1));
// 2. an ordinary bar chart: the names under the bars, the values over them
const days = [['Jan', 19], ['Apr', 14], ['Jul', 1], ['Oct', 16]]; const id = (n) => n.toLowerCase();
const chart = { type: 'diagram', id: 'bars', title: 'Rainy days in four months', view: [200, 125], sources: [1],
  text: 'Rainy days in one town. January has 19, April 14, July 1 and October 16.',
  shapes: [...days.map(([n, v], i) => ({ kind: 'rect', id: id(n), at: [16 + 46 * i, 110 - (n === 'Jul' ? 5 : 5 * v)], size: [30, n === 'Jul' ? 5 : 5 * v], style: 'shaded' })), { kind: 'path', id: 'floor', points: [[6, 110], [194, 110]] }],
  labels: days.map(([n]) => ({ on: id(n), text: n, side: 'below' })) };
for (const [l, name] of [[c, 'x-bars'], [main, 'x-bars-main']]) { const m = structuredClone(l); const extra = name === 'x-bars' ? { summary: 'Read the chart' } : {}; m.lesson.blocks[1] = { ...chart, ...extra }; writeFileSync(`lessons/${name}.json`, JSON.stringify(m, null, 1)); }
