// The two buttons under a lesson's last card, and the words of a test under Ask.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { footOf } from '../src/page/foot.js';
import { practiceAsk, recapAsks, teachAsk, testAsk } from '../src/page/asks.js';

test('the last card has one main button: what was left, then a test once nothing was missed and new cases wait, then coming back to what was, else more practice', () => {
  for (const [how, main, beside] of [
    [{ left: true }, 'left', null],
    [{ left: true, here: true, missed: true }, 'left', null],
    [{ here: true }, 'test', 'practise'],
    [{ here: true, missed: true }, 'practise', 'test'],
    [{}, 'practise', 'test'],
    [{ missed: true }, 'practise', 'test'],
    [{ skill: true }, 'practise', null],
    [{ skill: true, here: true }, 'practise', null],
    [{ left: true, missed: true, back: true }, 'left', null],
    [{ missed: true, back: true }, 'back', 'practise'],
    [{ here: true, missed: true, back: true }, 'back', 'practise'],
    [{ here: true, back: true }, 'test', 'practise'],
    [{ back: true }, 'practise', 'test'],
    [{ set: true, back: true }, 'back', 'practise'],
    [{ set: true, missed: true, back: true }, 'back', 'practise'],
    [{ set: true, missed: true }, 'practise', 'test'],
    [{ skill: true, missed: true, back: true }, 'back', 'practise'],
    [{ skill: true, back: true }, 'practise', null],
  ]) {
    assert.deepEqual(footOf({ left: false, missed: false, here: false, set: false, back: false, skill: false, ...how }), { main, beside }, JSON.stringify(how));
  }
});

test('a test is asked for with the results so far and what was missed; a page with no chat names no tool', () => {
  const [words, more] = testAsk({ missed: 'step 2, “A”', results: '1 of 2 questions right first time', alone: false });
  assert.equal(words, 'Can you test me on this?');
  assert.equal(more, 'Please make it a mock exam of 10 new questions at my level (use the exam tool with the same research, or the practice tool if you don’t have it). Here are my results so far. 1 of 2 questions right first time. Ask again, on new cases, what I missed the first time. That was step 2, “A”.');
  assert.match(testAsk({ missed: 'step 2, “A”', unchecked: 'step 3, “B”' })[1], /what I missed the first time\. That was step 2, “A”\. Also ask me about step 3, “B”\.$/);
  assert.doesNotMatch(testAsk({ unchecked: 'step 3, “B”' })[1], /missed/);
  assert.match(testAsk({ missed: 'step 2, “A”', unsure: 'step 4, “C”' })[1], /missed the first time\. That was step 2, “A”\. Ask again, on new cases, what I got right but wasn’t sure of\. That was step 4, “C”\.$/);
  assert.doesNotMatch(testAsk({ unsure: 'step 4, “C”', unchecked: 'step 3, “B”' })[1], /missed/);
  assert.doesNotMatch(testAsk({ alone: true })[1], /tool|results|missed/);
});

test('more practice aims at what was missed, else at what was right but not sure, else at what was not checked, and asks for the rest beside it', () => {
  const [missed, unsure, unchecked] = ['step 2, “A”', 'step 4, “C”', 'step 3, “B”'];
  const ask = (given) => practiceAsk({ on: 'Salt', ...given });
  const start = 'Please give me more practice on Salt (use the practice tool)';
  assert.equal(ask({}), `${start}.`);
  assert.equal(ask({ missed, results: '1 of 2 questions right first time' }), `${start}. Aim at what I missed the first time. That was ${missed}. Here are my results. 1 of 2 questions right first time.`);
  assert.equal(ask({ unsure }), `${start}. Aim at what I got right but wasn’t sure of. That was ${unsure}.`);
  assert.equal(ask({ unchecked }), `${start}. Aim at ${unchecked}.`);
  assert.equal(ask({ missed, unsure, unchecked }), `${start}. Aim at what I missed the first time. That was ${missed}. Ask again, on new cases, what I got right but wasn’t sure of. That was ${unsure}. Also ask me about ${unchecked}.`);
  assert.equal(ask({ unsure, unchecked, alone: true }), `Please give me more practice on Salt. Aim at what I got right but wasn’t sure of. That was ${unsure}. Also ask me about ${unchecked}.`);
});

test('Teach me says what went wrong: a wrong answer, one left open and one not sure, each its own way', () => {
  const each = [
    { n: 1, q: 'Which?', state: 'miss', said: 'a', truth: 'b', counts: 'Anything from 1 to 2 counts.' },
    { n: 2, q: 'Why?', state: 'open', said: '', truth: 'c' },
    { n: 3, q: 'Who?', state: 'unsure', said: 'd', truth: 'd' },
  ];
  const words = teachAsk({ topic: 'T', subject: 'S', got: '1 of 2 correct', each, next: 'U', alone: false });
  assert.equal(
    words,
    'Please teach me “T” in a short lesson of 3 or 4 steps, about 5 minutes (use the teach tool with the same research). I took a test on “S” and got 1 of 2 correct there. Question 1 is “Which?” I said “a”. The answer is “b”. Anything from 1 to 2 counts. Question 2 is “Why?” I left it open. The answer is “c”. Question 3 is “Who?” I said “d”, which is right, but I was not sure. Start from what I got wrong, and end with two new questions on it. Then offer me “U” the same way.',
  );
  assert.doesNotMatch(teachAsk({ topic: 'T', subject: 'S', got: '', each, next: undefined, alone: true }), /tool|and got|offer/);
});

test('a skill’s last card asks for a quiz, a lesson’s for a test', () => {
  assert.equal(recapAsks(false)[0], 'Can you quiz me on this lesson?');
  assert.equal(recapAsks(false, false, 'Can you test me on this?')[0], 'Can you test me on this?');
});
