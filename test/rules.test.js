import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkBrief, copyFinder } from '../src/research/brief.js';
import { checkLesson, lessonNotes } from '../src/lesson/check.js';

const load = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
const BALI = await load('balisong-y2k');
const QUICK = await load('quicksort');
const copy = (x) => structuredClone(x);
const has = (problems, re) => assert.ok(problems.some((p) => re.test(p)), problems.join('\n') || '(no problems)');

test('the two worked examples pass every rule', () => {
  for (const ex of [BALI, QUICK]) {
    assert.deepEqual(checkBrief(ex.research), []);
    assert.deepEqual(checkLesson(ex.lesson, { brief: ex.research }), []);
  }
});

test('the worked examples do what the guidance asks: a title on every block, a reason on every choice and predict question, a prediction before its answer', async () => {
  const PY = await load('python-basics');
  for (const ex of [BALI, QUICK, PY]) assert.deepEqual(lessonNotes(ex.lesson), [], ex.lesson.topic);
  const kinds = QUICK.lesson.blocks.map((b) => b.type);
  assert.ok(kinds.indexOf('quiz') < kinds.indexOf('compare'), 'the predict question comes before the table that answers it');
});

// ---- The research brief ------------------------------------------------------------------------------------------

const BRIEF_CASES = [
  ['too few sources', (b) => (b.sources = b.sources.slice(0, 2)), /sources: must have 3 to 20/],
  ['every source on one website', (b) => b.sources.forEach((s) => (s.url = 'https://example.com/' + s.id)), /use at least 2 different/],
  ['a URL that is not one', (b) => (b.sources[0].url = 'squid industries blog'), /sources\[0\]\.url: must be the full http/],
  ['a fact citing nothing', (b) => (b.facts[0].sources = []), /facts\[0\]\.sources: must list/],
  ['a fact citing a source that is not there', (b) => (b.facts[0].sources = [99]), /facts\[0\]\.sources\[0\]: 99 is not a source id/],
  ['a skill with no safety advice', (b) => delete b.safety, /safety: must be a list/],
  ['a reference to an article, not a video', (b) => (b.references[0].source = 1), /source 1 is not a video/],
  ['a reference that ends before it starts', (b) => (b.references[0].end = 0), /references\[0\]\.end: must be after start/],
  ['two sources with one id', (b) => (b.sources[1].id = 1), /sources\[1\]\.id: 1 is used/],
];
for (const [name, breakIt, re] of BRIEF_CASES) {
  test(`research refused: ${name}`, () => {
    const b = copy(BALI.research);
    breakIt(b);
    has(checkBrief(b), re);
  });
}

test('research on a skill holds together without pro footage', () => {
  const b = copy(BALI.research);
  delete b.references;
  assert.deepEqual(checkBrief(b), []);
});

test('pro footage references are only for skills', () => {
  const b = copy(QUICK.research);
  b.references = [];
  has(checkBrief(b), /references: are for skills/);
});

// ---- Practice must not copy the sources ---------------------------------------------------------------------------

const EXAMPLES = [{ text: 'Sort the array [5, 3, 8, 1] with quicksort using the last element as the pivot and count the swaps.', source: 2 }];

test('a problem that copies a source exercise is caught; a new one is not', () => {
  const copied = copyFinder(EXAMPLES);
  assert.equal(copied('Sort the array [5, 3, 8, 1] with quicksort using the last element as the pivot and count the swaps.'), EXAMPLES[0]);
  assert.equal(copied('Use quicksort with the last element as the pivot on [5, 3, 8, 1]: count the swaps.'), EXAMPLES[0], 'same numbers, reworded');
  assert.equal(copied('Sort the array [9, 4, 7, 2] with quicksort using the last element as the pivot and count the swaps.'), EXAMPLES[0], 'other numbers, in the same words');
  assert.equal(copied('A librarian partitions 7 returned books by height around the last one. How many books end up left of it if the heights are 12, 30, 9, 25, 14, 18, 20?'), null);
  const SHELF = [{ text: 'Sort a shelf of books by height with quicksort and say which book is the pivot.', source: 2 }];
  assert.equal(copyFinder(SHELF)('Sort a shelf of books by colour, then explain how you picked where to begin.'), null, 'a third of the words, and no numbers in either');
  assert.equal(copied('A train has seats 5, 3, 8 and 1 free. Who sits where?'), null, 'the same numbers, in words of its own');
});

test('a lesson whose practice copies the brief\'s examples is refused', () => {
  const brief = { ...copy(QUICK.research), examples: [{ text: QUICK.lesson.blocks[4].problems[0].q, source: 2 }] };
  has(checkLesson(QUICK.lesson, { brief }), /problems\[0\]\.q: copies an exercise from source 2/);
});

// ---- The lesson --------------------------------------------------------------------------------------------------

const LESSON_CASES = [
  ['a written block citing nothing', BALI, (l) => delete l.blocks[0].sources, /blocks\[0\]\.sources: must list the ids/],
  ['a citation of a source the research does not have', BALI, (l) => (l.blocks[0].sources = [42]), /blocks\[0\]\.sources\[0\]: 42 is not a source/],
  ['a step jumping to a rig that is not there', BALI, (l) => (l.blocks[3].items[0].rig = 'nope'), /"nope" is not a rig block/],
  ['a step jumping past the end of the move', BALI, (l) => (l.blocks[3].items[0].t = 99), /must be a time in the rig's move, 0 to 3.2/],
  ['a rig whose keyframes go back in time', BALI, (l) => (l.blocks[2].keyframes[2].t = 0.5), /keyframes\[2\]\.t: must be after/],
  ['a rig whose parts loop', BALI, (l) => (l.blocks[2].parts[0].parent = 'bite') && (l.blocks[2].parts[0].axis = 'z'), /exactly one part with no parent|loop/],
  ['a keyframe turning a part with no hinge', BALI, (l) => (l.blocks[2].keyframes[1].joints.safe = 10), /joints\.safe: is not a part with a hinge/],
  ['footage of a reference the research does not have', BALI, (l) => (l.blocks[4].references = ['pro-ghost']), /"pro-ghost" is not a reference/],
  ['an algorithm the engine does not run', QUICK, (l) => (l.blocks[1].algorithm = 'bogo'), /algorithm: must be one of/],
  ['an algorithm input outside 1 to 99', QUICK, (l) => (l.blocks[1].input = [0, 5, 200]), /input: must be whole numbers from 1 to 99/],
  ['a number problem with no answer', QUICK, (l) => (l.blocks[4].problems[0].answer = 'fifteen'), /answer: must be a number/],
  ['a practice problem with no worked solution', QUICK, (l) => delete l.blocks[4].problems[1].solution, /solution: must be a list/],
];
for (const [name, ex, breakIt, re] of LESSON_CASES) {
  test(`lesson refused: ${name}`, () => {
    const l = copy(ex.lesson);
    breakIt(l);
    has(checkLesson(l, { brief: ex.research }), re);
  });
}

test('a shape with no centre is a problem, not a crash', () => {
  const l = copy(BALI.lesson);
  delete l.blocks[1].shapes.find((s) => s.kind === 'circle').at;
  has(checkLesson(l, { brief: BALI.research }), /blocks\[1\]\.shapes\[3\]\.at: must be \[x, y\]/);
});

test('footage needs research on a skill', () => {
  const l = copy(BALI.lesson);
  has(checkLesson(l, { brief: { ...copy(BALI.research), kind: 'concept' } }), /the research brief is not for a skill/);
});

test('anything that is not a lesson is refused, not thrown on', () => {
  for (const bad of [null, 3, [], { topic: 'x', goal: 'y', blocks: [null, { type: 'rig', id: 'r', parts: [null], keyframes: [null] }, { type: 'practice', id: 'p', problems: [null, {}] }] }]) {
    assert.ok(checkLesson(bad, { brief: BALI.research }).length > 0);
  }
  for (const bad of [null, 'x', { topic: 'x' }, { ...copy(BALI.research), sources: [null, 1] }]) assert.ok(checkBrief(bad).length > 0);
});

// ---- Code blocks and pace ----------------------------------------------------------------------------------------

const PY = await load('python-basics');
const codeAt = (lesson, id) => lesson.blocks.find((b) => b.id === id);
const CODE_CASES = [
  ['a modify block with no solution to mark against', (l) => delete codeAt(l, 'squares').solution, /solution: is needed for modify/],
  ['a predict block with a solution', (l) => (codeAt(l, 'predict-list').solution = 'print(1)'), /solution: is only for modify and make/],
  ['code that waits for input()', (l) => (codeAt(l, 'predict-list').code = "name = input('Name? ')\nprint(name)"), /uses input\(\)/],
  ['a solution that is just the starting code', (l) => (codeAt(l, 'squares').solution = codeAt(l, 'squares').code), /same as the starting code/],
  ['a predict block with nothing to read', (l) => (codeAt(l, 'predict-list').code = '   '), /code: must not be empty/],
  ['code too long to read', (l) => (codeAt(l, 'predict-list').code = Array.from({ length: 70 }, (_, i) => `print(${i})`).join('\n')), /at most 60 lines/],
  ['a language the page cannot run', (l) => (codeAt(l, 'predict-list').language = 'ruby'), /language: must be one of python/],
  ['an unknown pace', (l) => (l.pace = 'fast'), /pace: must be one of steps, page/],
  ['a code block citing nothing', (l) => delete codeAt(l, 'total').sources, /sources: must list/],
];
for (const [name, breakIt, re] of CODE_CASES) {
  test(`lesson refused: ${name}`, () => {
    const l = copy(PY.lesson);
    breakIt(l);
    has(checkLesson(l, { brief: PY.research }), re);
  });
}

test('the Python example passes, a make block may start empty, and the page may be asked to show everything at once', () => {
  assert.deepEqual(checkLesson(PY.lesson, { brief: PY.research }), []);
  const l = copy(PY.lesson);
  codeAt(l, 'total').code = '';
  l.pace = 'page';
  assert.deepEqual(checkLesson(l, { brief: PY.research }), []);
});

test('a write-it prompt that copies a source exercise is refused like copied practice', () => {
  const l = copy(PY.lesson);
  codeAt(l, 'total').prompt = 'Write a function called is_palindrome that takes a string argument and returns True if it is a palindrome and False otherwise.';
  has(checkLesson(l, { brief: PY.research }), /prompt: copies an exercise from source 3/);
});

// ---- A new case for the review ("again") ---------------------------------------------------------------------------

// A question or problem's "again" is the same kind on a new case, without kind: the review asks it in place of the one
// the student missed.
const AGAIN = {
  choice: { q: 'Quicksort with a random pivot sorts a list already in order. Compared with a shuffled list, it makes…', options: ['far more comparisons', 'about the same'], answer: 1, why: ['A random pivot is rarely the largest item, so the splits stay even.', null], because: 'A random pivot splits a sorted list about as evenly as a shuffled one.', hint: 'Is a random pivot often the largest item?' },
  number: { q: 'Lomuto quicksort sorts [3, 6, 9, 12], already in order. How many comparisons with a pivot does it make?', answer: 6, tolerance: 0, unit: 'comparisons', hint: 'Add up one less than each range size.', solution: ['3 + 2 + 1 = 6.'] },
  text: { q: 'Which item does Lomuto partitioning take as the pivot?', accept: ['the last item', 'last'], solution: ['The last item of the range.'] },
};
const choice = { kind: 'choice', q: 'Which pivot makes a sorted list the slowest case?', options: ['the last item', 'a random item'], answer: 0, why: [null, 'A random pivot is rarely the largest item.'] };
const withAgain = (question, problems) => ({
  topic: 'Quicksort',
  goal: 'Explain why a sorted list is the slowest case.',
  blocks: [
    { type: 'quiz', id: 'check', questions: [question], sources: [2] },
    { type: 'practice', id: 'practice', problems, sources: [2] },
  ],
});
const number = { kind: 'number', q: 'Lomuto quicksort sorts [2, 4, 6, 8, 10, 12], already in order. How many comparisons does it make?', answer: 15, solution: ['5 + 4 + 3 + 2 + 1 = 15.'] };
const text = { kind: 'text', q: 'Name one way to pick the pivot that avoids the slow case.', accept: ['random'], solution: ['Pick it at random.'] };

test('choice and predict questions and every kind of practice problem may have "again": the same kind on a new case', () => {
  const { because: _because, ...picked } = AGAIN.choice;
  const problems = [{ ...number, again: AGAIN.number }, { ...text, again: AGAIN.text }, { ...choice, solution: ['The last item.'], again: { ...picked, solution: ['A random item.'] } }];
  const lesson = withAgain({ ...choice, again: AGAIN.choice }, problems);
  assert.deepEqual(checkLesson(lesson, { brief: QUICK.research }), []);
  const predict = { ...choice, kind: 'predict', again: AGAIN.choice };
  assert.deepEqual(checkLesson(withAgain(predict, [number]), { brief: QUICK.research }), []);
});

const AGAIN_CASES = [
  ['an "again" that is not one', (l) => (l.blocks[0].questions[0].again = 'the same with 7 items'), /^blocks\[0\]\.questions\[0\]\.again: must be an object$/],
  ['an "again" whose answer is not one of its options', (l) => (l.blocks[0].questions[0].again.answer = 2), /^blocks\[0\]\.questions\[0\]\.again\.answer: must be the index of the right option, 0 to 1$/],
  ['an "again" with no why for a wrong option', (l) => (l.blocks[0].questions[0].again.why = [null]), /^blocks\[0\]\.questions\[0\]\.again\.why: must have one entry per option/],
  ['an "again" that names its kind', (l) => (l.blocks[0].questions[0].again.kind = 'choice'), /^blocks\[0\]\.questions\[0\]\.again: has fields it does not take: kind \(it takes q, options, answer, why, because, hint, reveal, diagram, highlight, hide, image\)$/],
  ['an "again" that reveals a drawing the lesson has not', (l) => (l.blocks[0].questions[0].again.reveal = { diagram: 'tree' }), /^blocks\[0\]\.questions\[0\]\.again\.reveal\.diagram: "tree" is not a diagram in this lesson$/],
  ['an "again" with no question', (l) => delete l.blocks[0].questions[0].again.q, /^blocks\[0\]\.questions\[0\]\.again\.q: must be some text$/],
  ['a number "again" with no number', (l) => (l.blocks[1].problems[0].again.answer = 'six'), /^blocks\[1\]\.problems\[0\]\.again\.answer: must be a number$/],
  ['an "again" with no worked solution', (l) => delete l.blocks[1].problems[0].again.solution, /^blocks\[1\]\.problems\[0\]\.again\.solution: must be a list/],
  ['a text "again" with no answer to accept', (l) => delete l.blocks[1].problems[1].again.accept, /^blocks\[1\]\.problems\[1\]\.again\.accept: must be a list/],
];
for (const [name, breakIt, re] of AGAIN_CASES) {
  test(`lesson refused: ${name}`, () => {
    const l = withAgain({ ...choice, again: copy(AGAIN.choice) }, [{ ...number, again: copy(AGAIN.number) }, { ...text, again: copy(AGAIN.text) }]);
    breakIt(l);
    has(checkLesson(l, { brief: QUICK.research }), re);
  });
}

test('an order question’s "again" is held to what the question is, and a choice problem’s has no "because", as the problem has none', () => {
  const order = { kind: 'order', q: 'Put the partition in order.', items: ['Pick the pivot', 'Move the smaller items left', 'Put the pivot after them'], again: { q: 'x', items: ['a', 'b'] } };
  const picked = { ...choice, solution: ['The last item.'], again: { ...AGAIN.choice, solution: ['A random item.'] } };
  const problems = checkLesson(withAgain(order, [picked]), { brief: QUICK.research });
  has(problems, /^blocks\[0\]\.questions\[0\]\.again\.items: must have 3 to 8 entries, not 2$/);
  has(problems, /^blocks\[1\]\.problems\[0\]\.again: has fields it does not take: because/);
});

test('an "again" that copies a source exercise is refused like the question it stands in for', () => {
  const brief = { ...copy(QUICK.research), examples: [{ text: AGAIN.number.q, source: 2 }] };
  has(checkLesson(withAgain(choice, [{ ...number, again: AGAIN.number }]), { brief }), /^blocks\[1\]\.problems\[0\]\.again\.q: copies an exercise from source 2/);
});
