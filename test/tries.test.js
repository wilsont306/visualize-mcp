// "Try it" on a steps block: do the move a number of times and count how many worked, against a target. The server
// checks the field strictly; the page drops one it can't read and keeps the steps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkLesson, readLesson } from '../src/lesson/check.js';

const BALI = JSON.parse(await readFile(new URL('../docs/examples/balisong-y2k.json', import.meta.url), 'utf8'));
const withTries = (tries) => {
  const lesson = structuredClone(BALI.lesson);
  lesson.blocks.find((b) => b.type === 'steps').tries = tries;
  return lesson;
};
const at = `blocks[${BALI.lesson.blocks.findIndex((b) => b.type === 'steps')}].tries`;

test('a steps block may ask for tries: how many times, how many should work, and what counts', () => {
  assert.deepEqual(checkLesson(withTries({ count: 10, target: 8 }), { brief: BALI.research }), []);
  assert.deepEqual(checkLesson(withTries({ count: 10, target: 8, what: 'The handle lands back in your grip, fingers clear.' }), { brief: BALI.research }), []);
  const r = readLesson(withTries({ count: 5, target: 5 }), { brief: BALI.research });
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.lesson.blocks.find((b) => b.type === 'steps').tries, { count: 5, target: 5 });
});

const BAD = [
  ['not an object', 10, new RegExp(`^${at.replace(/[[\]]/g, '\\$&')}: must be an object`)],
  ['no count', { target: 8 }, /\.tries\.count: must be a whole number from 2 to 30/],
  ['one try', { count: 1, target: 1 }, /\.tries\.count: must be a whole number from 2 to 30/],
  ['a fraction', { count: 10, target: 7.5 }, /\.tries\.target: must be a whole number from 1 to 10/],
  ['more to land than to do', { count: 10, target: 12 }, /\.tries\.target: must be a whole number from 1 to 10/],
  ['an empty what', { count: 10, target: 8, what: ' ' }, /\.tries\.what: must be some text/],
  ['a field it does not take', { count: 10, target: 8, rest: 30 }, /\.tries: has fields it does not take: rest \(it takes count, target, what\)/],
];

for (const [name, tries, re] of BAD) {
  test(`tries: ${name} is refused by the server, and dropped by the page with the steps kept`, () => {
    const lesson = withTries(tries);
    const strict = checkLesson(lesson, { brief: BALI.research });
    assert.ok(strict.some((p) => re.test(p)), strict.join('\n') || '(no problems)');
    // The page: the steps stay, without the tries it can't read; the model still hears why.
    const r = readLesson(lesson, { brief: BALI.research });
    if (name === 'a field it does not take') {
      assert.deepEqual(r.problems, [], 'a field the page does not know is ignored, as everywhere');
      return;
    }
    assert.equal(r.lesson.blocks.length, BALI.lesson.blocks.length, 'no block left out');
    assert.deepEqual(r.leftOut, []);
    const steps = r.lesson.blocks.find((b) => b.type === 'steps');
    assert.equal('tries' in steps, false);
    const { tries: _given, ...rest } = BALI.lesson.blocks.find((b) => b.type === 'steps');
    assert.deepEqual(steps, rest);
    assert.ok(r.problems.some((p) => re.test(p)), r.problems.join('\n'));
    assert.ok('tries' in lesson.blocks.find((b) => b.type === 'steps'), 'the lesson given is not changed');
  });
}

test('a steps block with a problem of its own is still left out, tries or not', () => {
  const lesson = withTries({ count: 10, target: 30 });
  lesson.blocks.find((b) => b.type === 'steps').items[0].text = '';
  const r = readLesson(lesson, { brief: BALI.research });
  assert.equal(r.lesson.blocks.some((b) => b.type === 'steps'), false);
  assert.equal(r.leftOut.length, 1);
});
