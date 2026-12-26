// Code with lines of its own in a quiz or practice: the question, its options and what is said of the answer keep the lines
// and their indents, whether Claude fenced the code or only wrote it so. All else is put on one line, as ever.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkLesson, cleanLesson, readLesson } from '../src/lesson/check.js';
import { keepCode, onOneLine, wordsOnly } from '../src/lesson/lines.js';
import { clip, quoted } from '../src/page/asks.js';

const { lesson: LESSON, research: BRIEF } = JSON.parse(await readFile(new URL('../docs/examples/python-basics.json', import.meta.url), 'utf8'));
const LOOP = 'nums = [2, 4, 6, 7]\nfor n in nums:\n    if n % 2 == 0:\n        nums.remove(n)\nprint(nums)';
const block = (code) => `\`\`\`\n${code}\n\`\`\``;

test('lines that are code keep their breaks and indents; the words round them are put on one line', () => {
  assert.equal(keepCode(`What does\nthis print?\n\n${LOOP}`), `What does this print?\n${block(LOOP)}`);
  assert.equal(keepCode(`${LOOP}\n\nWhat comes\nout?`), `${block(LOOP)}\nWhat comes out?`);
  assert.equal(keepCode('What prints?\n\n    a = 1\n    print(a)  \n\n'), `What prints?\n${block('a = 1\nprint(a)')}`, 'the margin all lines share goes');
  assert.equal(keepCode('What does it print?\n```python\nx = 5\n\nx\n```\nThink first.'), `What does it print?\n${block('x = 5\n\nx')}\nThink first.`, 'fenced');
  for (const code of [
    'for n in nums:\n    print(n)',
    'def twice(a):\n    # it makes two of the one\n    return a * 2',
    'try:\n    n = int("a")\nexcept ValueError:\n    n = 0',
    'SELECT name\nFROM people\nWHERE age > 30;',
    'function f(a) {\n  return a * 2;\n}\nconsole.log(f(3));',
    '<ul>\n  <li>One</li>\n</ul>',
    '>>> x = [1]\n>>> x\n[1]',
    'print("one line of words that go on")',
  ]) assert.equal(keepCode(`Which is it?\n${code}`), `Which is it?\n${block(code)}`);
  assert.equal(keepCode('What is x after this code?\nx = 5\ny = x\nx = 7'), `What is x after this code?\n${block('x = 5\ny = x\nx = 7')}`, 'names given values, where the question speaks of code');
});

test('what is no code is on one line, as it was', () => {
  for (const [text, flat] of [
    ['Known:\nm = 2 kg\na = 3 m/s²\n\nWhat is F?', 'Known: m = 2 kg a = 3 m/s² What is F?'],
    ['f(x) = 2x + 1\nWhat is f(3)?', 'f(x) = 2x + 1 What is f(3)?'],
    ['if you are sure:\n  do it now', 'if you are sure: do it now'],
    ['NaCl(aq)\nAgNO3(aq)', 'NaCl(aq) AgNO3(aq)'],
    ['Two things:\n- one\n- another', 'Two things: - one - another'],
    ['Look here ```\nand no end', 'Look here ``` and no end'],
  ]) assert.equal(keepCode(text), flat);
  assert.equal(keepCode('two  spaces stay'), 'two  spaces stay');
});

test('done again it changes nothing, and a list, a length and a message have the code as they need it', () => {
  const kept = keepCode(`What does this print?\n${LOOP}\nThink.`);
  assert.equal(keepCode(kept), kept);
  assert.equal(onOneLine(kept), `What does this print? ${LOOP.replace(/\s*\n\s*/g, ' ')} Think.`);
  assert.equal(wordsOnly(kept), 'What does this print? Think.');
  assert.equal(quoted(kept), `“What does this print?\n${block(LOOP)}\nThink.”`);
  assert.equal(clip(kept, 40), 'What does this print? nums = [2, 4, 6,…', 'cut, it is on one line, with no fence left open');
});

test('in a lesson the question, options, reasons, hint, solution and the new case keep code; other fields do not', () => {
  const code = 'What prints?\nx = 1\nprint(x)';
  const kept = `What prints?\n${block('x = 1\nprint(x)')}`;
  const q = { q: code, options: [code], why: [null, code], because: code, hint: code, items: [code] };
  const p = { q: code, solution: [code], wrong: [{ answer: 1, why: code }], accept: [code] };
  const clean = cleanLesson({ topic: code, blocks: [{ type: 'quiz', title: code, questions: [{ ...q, again: q }] }, { type: 'practice', problems: [p] }] });
  const flat = 'What prints? x = 1 print(x)';
  const want = { q: kept, options: [kept], why: [null, kept], because: kept, hint: kept, items: [flat] };
  assert.deepEqual(clean, {
    topic: flat,
    blocks: [{ type: 'quiz', title: flat, questions: [{ ...want, again: want }] }, { type: 'practice', problems: [{ q: kept, solution: [kept], wrong: [{ answer: 1, why: kept }], accept: [flat] }] }],
  });
  assert.deepEqual(cleanLesson(clean), clean);
});

test('the rows round code count for no length: a question that was short enough still is, and the page reads what the server kept', () => {
  const lesson = structuredClone(LESSON);
  const quiz = lesson.blocks.find((b) => b.type === 'quiz');
  const at = lesson.blocks.indexOf(quiz);
  const long = (n) => `What does this print?\n\nprint("${'a'.repeat(n - 31)}")`;
  quiz.questions[0].q = long(400);
  assert.equal(onOneLine(keepCode(long(400))).length, 400);
  assert.deepEqual(checkLesson(cleanLesson(lesson), { brief: BRIEF }), []);
  const shown = readLesson(cleanLesson(lesson), { brief: BRIEF }).lesson.blocks[at].questions[0].q;
  assert.equal(shown, keepCode(long(400)));
  quiz.questions[0].q = long(401);
  assert.match(checkLesson(cleanLesson(lesson), { brief: BRIEF }).join(), /must be at most 400 characters, not 401/);
});
