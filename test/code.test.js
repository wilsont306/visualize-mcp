// Python's errors in plain words (src/page/codeview.js): the line in the student's code, and what it means. And steps that go
// through a program of the lesson ("code", with the "lines" each step is about).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkLesson, lessonNotes, readLesson } from '../src/lesson/check.js';
import { plainError } from '../src/page/codeview.js';

const tb = (line, last) => `Traceback (most recent call last):\n  File "<exec>", line ${line}, in <module>\n${last}`;

test('the errors beginners meet most are explained in plain words, with their line', () => {
  assert.deepEqual(plainError(tb(2, 'IndexError: list index out of range')), { line: 2, text: 'You asked for a position past the end of the list. Positions start at 0, so the last one is `len(...) - 1`.' });
  assert.match(plainError(tb(1, "NameError: name 'totl' is not defined")).text, /doesn't know the name `totl`/);
  assert.match(plainError(tb(3, "TypeError: unsupported operand type(s) for +: 'int' and 'list'")).text, /on an int and a list,/);
  assert.match(plainError(tb(3, 'TypeError: can only concatenate str (not "int") to str')).text, /joined text and an int with \+/);
  assert.match(plainError(tb(4, "AttributeError: 'NoneType' object has no attribute 'append'")).text, /\.sort\(\) or \.append\(\)/);
  // The same error for a function with no case that ends it, one whose case is never reached, and one that is only too deep.
  assert.equal(plainError(tb(6, 'RecursionError: maximum recursion depth exceeded')).text, 'A function called itself about 1,000 times, and Python stopped it. Either no call ever reaches a case that ends it, or there are too many calls.');
  const syntax = 'Traceback (most recent call last):\n  File "<exec>", line 1\n    for n in range(3)\n                     ^\nSyntaxError: expected \':\'';
  assert.deepEqual(plainError(syntax), { line: 1, text: 'A line starting with if, for, while, def or else needs a `:` at the end.' });
});

test('the line is the last one in the student code, and an unknown error has no words but keeps its line', () => {
  const nested = 'Traceback (most recent call last):\n  File "<exec>", line 5, in <module>\n  File "<exec>", line 2, in total\nZeroDivisionError: division by zero';
  assert.deepEqual(plainError(nested), { line: 2, text: 'You divided by zero.' });
  assert.deepEqual(plainError(tb(7, 'OverflowError: math range error')), { line: 7, text: null });
  assert.deepEqual(plainError('Stopped after 5 seconds. The code may loop forever.'), { line: null, text: null });
});

const { lesson: PYTHON, research: BRIEF } = JSON.parse(await readFile(new URL('../docs/examples/python-basics.json', import.meta.url), 'utf8'));
const guess = PYTHON.blocks.findIndex((b) => b.id === 'predict-list'); // three lines
// The example with steps through its program right after it (or before it), changed by change(steps, lesson).
const walked = (change = () => {}, where = guess + 1) => {
  const lesson = structuredClone(PYTHON);
  const steps = { type: 'steps', id: 'walk', title: 'Line by line', summary: 'See each line at work.', code: 'predict-list', items: [{ text: 'Make the list.', lines: [1] }, { text: 'Look at line 2, then at line 3.', lines: [2, 3] }], sources: [1] };
  lesson.blocks.pop(); // it is as long as a lesson may be
  lesson.blocks.splice(where, 0, steps);
  change(steps, lesson);
  return lesson;
};
const problems = (lesson) => checkLesson(lesson, { brief: BRIEF });

test('steps can name the program they go through, and the lines each one is about', () => {
  const lesson = walked();
  assert.deepEqual(problems(lesson), []);
  assert.deepEqual(lessonNotes(lesson).filter((n) => /walk/.test(n)), [], 'the code stands with them, after the guess at it: nothing to say');
  const r = readLesson(lesson, { brief: BRIEF });
  assert.deepEqual([r.problems, r.lesson], [[], lesson]);
});

test('a program the lesson does not have, a line it does not have, and a second picture are refused; the page shows the steps without', () => {
  const at = `blocks[${guess + 1}]`;
  for (const [what, change, said] of [
    ['no such block', (s) => (s.code = 'nope'), `${at}.code: "nope" is not a code block in this lesson (code blocks: predict-list, predict-copy, squares, total)`],
    ['a block that is no code', (s) => (s.code = 'intro'), `${at}.code: "intro" is not a code block in this lesson (code blocks: predict-list, predict-copy, squares, total)`],
    ['a drawing as well', (s) => (s.diagram = 'indexes'), `${at}.code: is one picture too many: steps show a diagram, a rig or the code they go through`],
    ['a line past the last', (s) => (s.items[1].lines = [3, 4]), `${at}.items[1].lines[1]: must be a line of the code, 1 to 3`],
    ['a line of no code', (s) => delete s.code, `${at}.items[0].lines: needs the block to name the code block they are lines of, in "code"`],
  ]) {
    const lesson = walked(change);
    assert.ok(problems(lesson).includes(said), `${what}: ${problems(lesson).join(' | ')}`);
    const shown = readLesson(lesson, { brief: BRIEF });
    assert.deepEqual(shown.leftOut, [], `${what}: nothing is left out`);
    assert.equal(shown.lesson.blocks[guess + 1].code, undefined, what);
  }
});

test('teach says so when steps speak of a line by its number with no code to see, or give away a guess', () => {
  const unseen = (lesson) => lessonNotes(lesson).filter((n) => /walk/.test(n));
  const bare = (s) => (delete s.code, s.items.forEach((i) => delete i.lines));
  assert.deepEqual(unseen(walked(bare)), ['"walk" speaks of a line of the code, which is not there to see. Next time name its block in "code", in place of a diagram, and give each step the "lines" it is about.']);
  const saying = (...texts) => unseen(walked((s) => (bare(s), s.items.forEach((i) => (i.text = 'Look.')), texts.forEach((text, k) => (s.items[k].text = text)))));
  for (const text of ['Python skips `return 0` and goes to the last line.', 'The next line calls it.', 'It is the first line of the function.', 'The bottom line is printed last.']) assert.equal(saying(text).length, 1, text);
  for (const text of ['Draw 3 lines.', 'He stands in the first line of people.', 'It prints a line.', 'Read the last line of the letter.', 'Draw the first line through both points.', 'Queue in the second line.', 'The bottom line is that it pays.', 'The bottom line: it pays.']) assert.deepEqual(saying(text), [], text);
  const alone = walked(bare);
  alone.blocks = alone.blocks.filter((b) => b.type !== 'code');
  alone.blocks.find((b) => b.id === 'walk').items[0].text = 'Open `app.js` and go to line 3.';
  assert.deepEqual(unseen(alone), [], 'a lesson with no code block has none to name');
  assert.deepEqual(unseen(walked(undefined, guess)), ['"walk" goes through code before the student has guessed what it prints. Next time put the steps after the guess.']);
});
