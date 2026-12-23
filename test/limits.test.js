// The lengths and counts a lesson is held to: the two limits raised, and what a reply says of a list that is too long.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkLesson, readLesson, LIMITS } from '../src/lesson/check.js';

const FORMAT = await readFile(new URL('../docs/lesson-format.md', import.meta.url), 'utf8');

const upto = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const long = (max, end) => String(end).padStart(max, 'x'); // a text of max characters that ends in end
const NOVEL = { kind: 'skill', sources: [{ id: 1 }, { id: 2 }], references: [], examples: [] };

// ---- The two limits raised ----------------------------------------------------------------------------------------

const QUICK = JSON.parse(await readFile(new URL('../docs/examples/quicksort.json', import.meta.url), 'utf8'));
const base = (type, fields) => ({ type, id: type, sources: [1], ...fields });
const lessonOf = (...blocks) => ({ topic: 'T', goal: 'G', blocks });
const check = (lesson) => checkLesson(lesson, { brief: NOVEL });

test('a problem takes 20 accepted answers and a photo the longest name Commons has, on the server and on the page', () => {
  assert.equal(LIMITS.accept, 20);
  assert.equal(LIMITS.file, 240);
  const accept = (n) => upto(n, (i) => `answer ${i}`);
  const typed = (n) => lessonOf(base('practice', { problems: [{ kind: 'text', q: 'Which one?', accept: accept(n), solution: ['This one.'], again: { q: 'And here?', accept: accept(n), solution: ['That one.'] } }] }));
  const pictured = (n) => ({ ...lessonOf(base('note', { text: 'A note.', image: { file: long(n, '.jpg'), alt: 'A beach' } })), image: { file: long(n, '.jpg'), alt: 'A beach' } });
  for (const lesson of [typed(9), typed(20), pictured(125), pictured(240)]) {
    assert.deepEqual(check(lesson), []);
    assert.deepEqual(readLesson(lesson, { brief: NOVEL }), { lesson, leftOut: [], problems: [] });
  }
  assert.deepEqual(check(typed(21)), ['blocks[0].problems[0].accept: must have 1 to 20 entries, not 21', 'blocks[0].problems[0].again.accept: must have 1 to 20 entries, not 21']);
  assert.deepEqual(check(pictured(241)), ['image.file: must be at most 240 characters, not 241', 'blocks[0].image.file: must be at most 240 characters, not 241']);
  assert.match(FORMAT, /1 to 20 answers/);
  assert.match(FORMAT, /at most 240 characters/);
});

// ---- A list that is too long --------------------------------------------------------------------------------------

test('a list that is too long is named with its count, and what is wrong inside it too, and nothing that is not wrong', () => {
  const circles = (n) => upto(n, (i) => ({ kind: 'circle', id: `s${i}`, at: [10 + i, 20], r: i === 3 ? -1 : 2 }));
  const drawing = (n) => ({ type: 'diagram', id: 'd', view: [200, 200], shapes: circles(n), labels: [{ on: 's0', text: 'First' }, { on: `s${n - 1}`, text: 'Last' }] });
  assert.deepEqual(check(lessonOf(drawing(41))), ['blocks[0].shapes: must have 1 to 40 entries, not 41', 'blocks[0].shapes[3].r: must be a number above 0']);
  // Also far over, where the end of the list is not read: a label on it is not said to be on nothing.
  assert.deepEqual(check(lessonOf({ ...drawing(150), view: [200, 200] })).filter((p) => /not a shape/.test(p)), []);

  // A path of too many points is still held against the drawing's edges.
  const path = { kind: 'path', id: 'p', points: upto(41, (i) => (i === 40 ? [201, 0] : [i, i])) };
  assert.deepEqual(check(lessonOf({ type: 'diagram', id: 'd', view: [200, 200], shapes: [path] })), ['blocks[0].shapes[0].points: must have 2 to 40 entries, not 41', 'blocks[0].shapes[0]: goes outside the diagram\'s view, 0 to 200 across and 0 to 200 down']);

  // Six options with five reasons: one option has to go, so a sixth reason is not asked for.
  const ask = { kind: 'choice', q: 'Which?', options: upto(6, (i) => `option ${i}`), answer: 0, why: [null, 'no', 'x'.repeat(401), 'no', 'no'] };
  assert.deepEqual(check(lessonOf(base('quiz', { questions: [ask] }))), ['blocks[0].questions[0].options: must have 2 to 5 entries, not 6', 'blocks[0].questions[0].why[2]: must be at most 400 characters, not 401']);
  // The same for five columns, with four cells in a row.
  const table = base('compare', { columns: upto(5, (i) => `column ${i}`), rows: [{ aspect: 'A row', cells: ['a', 'b', 'c', 'x'.repeat(401)] }] });
  assert.deepEqual(check(lessonOf(table)), ['blocks[0].columns: must have 2 to 4 entries, not 5', 'blocks[0].rows[0].cells[3]: must be at most 400 characters, not 401']);

  // Twenty-one parts: a keyframe that turns the last one, and a part that hangs from it, are right.
  const parts = upto(21, (i) => ({ id: `p${i}`, shape: 'box', size: [1, 1, 1], ...(i ? { parent: i === 1 ? 'p20' : 'p0', axis: 'x' } : {}) }));
  assert.deepEqual(check(lessonOf({ type: 'rig', id: 'r', parts, keyframes: [{ t: 0 }, { t: 1, joints: { p20: 90 }, caption: '' }] })), ['blocks[0].parts: must have 1 to 20 entries, not 21', 'blocks[0].keyframes[1].caption: must be some text']);

  // Thirteen blocks: a step may point at the diagram in the last one.
  const blocks = [base('steps', { diagram: 'd', items: [{ text: 'Look.', highlight: ['s0'] }, { text: 'x'.repeat(201) }] }), ...upto(11, (i) => ({ ...base('note', { text: 'A note.' }), id: `n${i}` })), drawing(3)];
  assert.deepEqual(check(lessonOf(...blocks)), ['blocks: must have 1 to 12 entries, not 13', 'blocks[0].items[1].text: must be at most 200 characters, not 201']);
});

test('a list of too few entries has them checked too', () => {
  const [n, w] = [{ text: 'x'.repeat(201) }, 'x'.repeat(401)];
  assert.deepEqual(check(lessonOf(base('steps', { items: [n] }))), ['blocks[0].items: must have 2 to 15 entries, not 1', 'blocks[0].items[0].text: must be at most 200 characters, not 201']);
  const ask = { kind: 'choice', q: 'Which?', options: ['a', 'b', 'c'], answer: 0, why: [null, w] };
  assert.deepEqual(check(lessonOf(base('quiz', { questions: [ask] }))), ['blocks[0].questions[0].why: must have one entry per option (3): why each wrong option is wrong, and null for the right one', 'blocks[0].questions[0].why[1]: must be at most 400 characters, not 401']);
  assert.deepEqual(check({ topic: 'T', goal: 'G', blocks: [] }), ['blocks: must have 1 to 12 entries, not 0']);
});

test('a list far too long is read to twice its limit, so one lesson cannot keep the server busy', () => {
  const cards = upto(1000, () => ({ front: '', back: 'b' }));
  const found = check(lessonOf(base('flashcards', { cards })));
  assert.equal(found[0], 'blocks[0].cards: must have 1 to 30 entries, not 1000');
  assert.deepEqual(found.slice(1), upto(60, (i) => `blocks[0].cards[${i}].front: must be some text`));
});

test('the page still leaves out a block with a list it takes to be too long, and shows the rest', () => {
  const l = structuredClone(QUICK.lesson);
  l.blocks.splice(1, 0, base('flashcards', { title: 'Too many', cards: upto(31, (i) => ({ front: `f${i}`, back: '' })) }));
  const { lesson, leftOut, problems } = readLesson(l, { brief: QUICK.research });
  assert.deepEqual(lesson, QUICK.lesson);
  assert.deepEqual(leftOut, [{ where: 'blocks[1]', part: 'block', title: 'Too many', at: 1 }]);
  assert.equal(problems[0], 'blocks[1].cards: must have 1 to 30 entries, not 31');
});
