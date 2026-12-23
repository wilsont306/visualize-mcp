// How the page reads a lesson: leniently, since a host may show an older copy of the page a lesson written for a newer
// one. The server still checks strictly (rules.test.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkLesson, readLesson } from '../src/lesson/check.js';

const load = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
const BALI = await load('balisong-y2k');
const QUICK = await load('quicksort');
const PY = await load('python-basics');
const copy = (x) => structuredClone(x);
const read = (lesson, research = QUICK.research) => readLesson(lesson, { brief: research });

test('the worked examples read as they are', () => {
  for (const ex of [BALI, QUICK, PY]) {
    const r = read(ex.lesson, ex.research);
    assert.deepEqual(r.lesson, ex.lesson);
    assert.deepEqual(r.leftOut, []);
    assert.deepEqual(r.problems, []);
  }
});

test('fields the page does not know are ignored at every level, and the server still refuses them', () => {
  const l = copy(BALI.lesson);
  l.minutes = 12;
  l.image = { file: 'Balisong.jpg', alt: 'A balisong', credit: 'new' };
  l.blocks[0].emphasis = 'key idea';
  l.blocks[1].shapes[0].shadow = true;
  l.blocks.find((b) => b.type === 'steps').items[0].video = { start: 2 };
  l.blocks.find((b) => b.type === 'rig').parts[0].material = 'steel';
  l.blocks.find((b) => b.type === 'quiz').questions[0].difficulty = 2;
  const r = read(l, BALI.research);
  assert.deepEqual(r.leftOut, []);
  assert.deepEqual(r.problems, []);
  assert.equal(r.lesson.blocks.length, l.blocks.length);
  // The server's check is unchanged: a field it does not know is a problem, so the model learns the format.
  const strict = checkLesson(l, { brief: BALI.research });
  for (const where of ['lesson', 'image', 'blocks[0]', 'blocks[1].shapes[0]']) assert.ok(strict.some((p) => p.startsWith(`${where}: has fields it does not take`)), strict.join('\n'));
});

test('a block it cannot show is left out, and noted at the block that followed it; the rest are shown in order', () => {
  const l = copy(QUICK.lesson);
  l.blocks.splice(1, 0, { type: 'video', id: 'clip', title: 'Watch a pro', url: 'https://example.com/v.mp4', sources: [1] });
  const r = read(l);
  assert.deepEqual(r.lesson.blocks.map((b) => b.id), QUICK.lesson.blocks.map((b) => b.id));
  assert.deepEqual(r.leftOut, [{ where: 'blocks[1]', part: 'block', title: 'Watch a pro', at: 1 }]);
  assert.match(r.problems.join('\n'), /^blocks\[1\]\.type: must be one of/);
  assert.deepEqual(r.lesson.blocks[0], l.blocks[0], 'the blocks kept are the ones given');
});

test('the last block left out is noted after the last one shown', () => {
  const l = copy(QUICK.lesson);
  l.blocks.push({ type: 'hologram', id: 'model', sources: [1] });
  const r = read(l);
  assert.deepEqual(r.leftOut, [{ where: `blocks[${QUICK.lesson.blocks.length}]`, part: 'block', title: null, at: QUICK.lesson.blocks.length }]);
});

test('a quiz question or practice problem it cannot show is left out of its block, which stays', () => {
  const l = copy(QUICK.lesson);
  const quiz = l.blocks.findIndex((b) => b.type === 'quiz');
  const practice = l.blocks.findIndex((b) => b.type === 'practice');
  l.blocks[quiz].questions.push({ kind: 'match', q: 'Match each part to its job.', pairs: [['pivot', 'splits']] });
  l.blocks[practice].problems.unshift({ kind: 'graph', q: 'Plot the comparisons.', solution: ['A line.'] });
  const r = read(l);
  assert.deepEqual(r.lesson.blocks[quiz].questions, QUICK.lesson.blocks[quiz].questions);
  assert.deepEqual(r.lesson.blocks[practice].problems, QUICK.lesson.blocks[practice].problems);
  assert.deepEqual(r.leftOut, [
    { where: `blocks[${quiz}].questions[1]`, part: 'question', title: null, at: quiz },
    { where: `blocks[${practice}].problems[0]`, part: 'problem', title: null, at: practice },
  ]);
  assert.equal(l.blocks[quiz].questions.length, 2, 'the lesson given is not changed');
});

test('a quiz with no question left to show is left out whole', () => {
  const l = copy(QUICK.lesson);
  const quiz = l.blocks.findIndex((b) => b.type === 'quiz');
  l.blocks[quiz].questions = [{ kind: 'match', q: 'Match each part to its job.', pairs: [] }];
  const r = read(l);
  assert.ok(!r.lesson.blocks.some((b) => b.type === 'quiz'));
  assert.deepEqual(r.leftOut, [{ where: `blocks[${quiz}]`, part: 'block', title: l.blocks[quiz].title, at: quiz }], 'noted with its own title');
});

test('what points at a block left out is left out too: a block, or just the question', () => {
  const l = copy(BALI.lesson);
  const diagram = l.blocks.findIndex((b) => b.type === 'diagram');
  l.blocks[diagram].shapes[0].kind = 'star';
  const r = read(l, BALI.research);
  const id = l.blocks[diagram].id;
  const pointing = l.blocks.filter((b) => b.diagram === id || b.stages?.some((s) => s.diagram === id) || b.cards?.some((c) => c.diagram === id));
  for (const b of [l.blocks[diagram], ...pointing]) assert.ok(!r.lesson.blocks.some((x) => x.id === b.id), `${b.id} is left out`);
  const labels = l.blocks.flatMap((b, i) => (b.questions ?? []).flatMap((q, k) => (q.diagram === id || q.reveal?.diagram === id ? [`blocks[${i}].questions[${k}]`] : [])));
  for (const where of labels) assert.ok(r.leftOut.some((x) => x.where === where && x.part === 'question'), `${where} is left out`);
  assert.ok(r.lesson.blocks.length > 0);
});

test('it shows nothing with no topic, no block it can show, or a lesson that does not match its research', () => {
  const cases = [
    ['no topic', (l) => delete l.topic, /^topic: must be some text/],
    ['no blocks', (l) => (l.blocks = []), /^blocks: must have/],
    ['no block it can show', (l) => (l.blocks = [{ type: 'video', id: 'a' }, { type: 'hologram', id: 'b' }]), /^blocks\[1\]\.type/m],
    ['a source the research does not have', (l) => (l.blocks[0].sources = [42]), /^blocks\[0\]\.sources\[0\]: 42 is not a source/],
  ];
  for (const [name, breakIt, re] of cases) {
    const l = copy(QUICK.lesson);
    breakIt(l);
    const r = read(l);
    assert.equal(r.lesson, null, name);
    assert.deepEqual(r.leftOut, [], name);
    assert.match(r.problems.join('\n'), re, name);
  }
  const footage = copy(BALI.lesson);
  footage.blocks.find((b) => b.type === 'footage').references = ['pro-ghost'];
  assert.equal(read(footage, BALI.research).lesson, null, 'footage of a reference the research does not have');
});

test('a goal, level, pace, photo or key points it cannot read are dropped, and the lesson is shown without them', () => {
  const l = copy(QUICK.lesson);
  Object.assign(l, { goal: { text: 'Sort it', image: 'x.jpg' }, level: 'expert', pace: 'swipe', image: { url: 'https://example.com/a.jpg' }, keyPoints: 'Split around a pivot.' });
  const r = read(l);
  assert.deepEqual(Object.keys(r.lesson).sort(), ['blocks', 'topic']);
  assert.equal(r.lesson.blocks.length, QUICK.lesson.blocks.length);
  assert.deepEqual(r.leftOut, []);
  assert.match(r.problems.join('\n'), /^goal: must be some text/m);
});

// A question's or problem's "again": a new case of it for the review to ask.
const AGAIN = {
  question: { q: 'Quicksort with a random pivot sorts a list already in order. Compared with a shuffled list, it makes…', options: ['far more comparisons', 'about the same', 'fewer comparisons'], answer: 1, why: ['A random pivot is rarely the largest item.', null, 'Sorted or not, each split compares every item with the pivot.'], because: 'A random pivot splits a sorted list about as evenly as a shuffled one.' },
  problem: { q: 'Lomuto quicksort sorts [3, 6, 9, 12], already in order. How many comparisons with a pivot does it make?', answer: 6, solution: ['3 + 2 + 1 = 6.'] },
};
const withAgain = () => {
  const l = copy(QUICK.lesson);
  const quiz = l.blocks.findIndex((b) => b.type === 'quiz');
  const practice = l.blocks.findIndex((b) => b.type === 'practice');
  l.blocks[quiz].questions[0].again = copy(AGAIN.question);
  const k = l.blocks[practice].problems.findIndex((p) => p.kind === 'number');
  l.blocks[practice].problems[k].again = copy(AGAIN.problem);
  return { l, quiz, practice, k };
};

test('"again" reads as it is, fields it does not know included', () => {
  const { l, practice, k } = withAgain();
  l.blocks[practice].problems[k].again.difficulty = 2;
  const r = read(l);
  assert.deepEqual(r.lesson, l);
  assert.deepEqual(r.leftOut, []);
  assert.deepEqual(r.problems, []);
});

test('an "again" it cannot read is dropped, and the question or problem is shown without it', () => {
  const { l, quiz, practice, k } = withAgain();
  l.blocks[quiz].questions[0].again.answer = 7;
  l.blocks[practice].problems[k].again = 'the same, with 7 items';
  const given = copy(l);
  const r = read(l);
  assert.deepEqual(r.leftOut, [], 'nothing is left out');
  const { again: _q, ...question } = l.blocks[quiz].questions[0];
  const { again: _p, ...problem } = l.blocks[practice].problems[k];
  assert.deepEqual(r.lesson.blocks[quiz].questions, [question]);
  assert.deepEqual(r.lesson.blocks[practice].problems[k], problem);
  assert.deepEqual(r.lesson.blocks.filter((_, i) => i !== quiz && i !== practice), l.blocks.filter((_, i) => i !== quiz && i !== practice));
  assert.match(r.problems.join('\n'), new RegExp(`^blocks\\[${quiz}\\]\\.questions\\[0\\]\\.again\\.answer: must be the index of the right option`, 'm'));
  assert.match(r.problems.join('\n'), new RegExp(`^blocks\\[${practice}\\]\\.problems\\[${k}\\]\\.again: must be an object`, 'm'));
  assert.deepEqual(l, given, 'the lesson given is not changed');
});

test('a question with a problem of its own is still left out, "again" or not', () => {
  const { l, quiz } = withAgain();
  l.blocks[quiz].questions.push({ ...copy(l.blocks[quiz].questions[0]), answer: 9 });
  const r = read(l);
  assert.equal(r.lesson.blocks[quiz].questions.length, 1);
  assert.deepEqual(r.leftOut, [{ where: `blocks[${quiz}].questions[1]`, part: 'question', title: null, at: quiz }]);
});

test('it takes more blocks than the server allows', () => {
  const l = copy(QUICK.lesson);
  l.blocks = Array.from({ length: 14 }, (_, i) => ({ ...copy(QUICK.lesson.blocks[0]), id: `idea${i}` }));
  assert.equal(read(l).lesson.blocks.length, 14);
  assert.ok(checkLesson(l, { brief: QUICK.research }).some((p) => p.startsWith('blocks: must have 1 to 12')));
});

test('anything that is not a lesson reads as nothing to show, and nothing throws', () => {
  const junk = [null, 3, 'lesson', [], {}, { topic: 'x' }, { topic: 'x', blocks: [null, 7, [], { type: 'quiz', id: 'q', questions: [null, { kind: 'choice' }] }] }];
  junk.push({ topic: 'x', goal: 'y', blocks: [{ type: 'diagram', id: 'd', view: [100, 100], shapes: [{ kind: 'circle', id: 'c', r: 5 }] }] });
  junk.push({ topic: 'x', goal: 'y', blocks: [{ type: 'rig', id: 'r', parts: [null, { id: 'a' }], keyframes: [null, { t: 'x' }] }, { type: 'practice', id: 'p', problems: [null, {}], sources: [1] }] });
  for (const given of junk) {
    const r = read(given);
    assert.equal(r.lesson, null, JSON.stringify(given));
    assert.ok(r.problems.length > 0, JSON.stringify(given));
  }
});
