// What Ask offers while the student still has something to say or guess, and what teach asks of a lesson's names,
// summaries and questions, so that nothing on screen gives away an answer the lesson asks for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { checkLesson, LIMITS } from '../src/lesson/check.js';
import { createLearn } from '../src/learn.js';
import { hostedStore } from '../src/store.js';
import { CODE_ASKS, changedAsks, checkAsks, unshownAsk } from '../src/page/asks.js';

const load = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
const EXAMPLES = [await load('balisong-y2k'), await load('quicksort'), await load('python-basics'), await load('photosynthesis-notes')];
const QUICK = EXAMPLES[1];
const FORMAT = await readFile(new URL('../docs/lesson-format.md', import.meta.url), 'utf8');
const HINT_FIRST = 'A hint first, please.';
const words = (q) => (Array.isArray(q) ? q[0] : q);

// ---- What Ask offers ------------------------------------------------------------------------------------------------

test('content-1, chat-4: right but not sure, with the reason still to write, Ask offers a hint toward it, not the reason', () => {
  const what = 'The question is “How many comparisons?”';
  const guessed = { right: true, said: '28', truth: '28', sure: 'guess' };
  const open = checkAsks(what, guessed, false);
  assert.equal(open.about, `${what} I answered “28” without being sure and it was right. The lesson asks me to say why in my own words first.`);
  assert.equal(words(open.list[0]), 'Can you give me a hint about why it’s right?');
  assert.ok(!open.list.map(words).includes('Why is that the right answer?'), 'no request for the reason itself');
  assert.equal(open.sealed, true, 'the lesson’s own questions wait too: one may hold the reason');
  // Once the reason is written or skipped, the answer and its reason are on the card: why, in full.
  const told = checkAsks(what, guessed, true);
  assert.equal(told.about, `${what} I answered “28” without being sure and it was right.`);
  assert.equal(told.list[0], 'Why is that the right answer?');
  assert.ok(!told.sealed);
});

test('chat-8: a check far from Ask can be named in its questions, so they read as being about it', () => {
  const what = 'The practice problem: “Where does 40 land?”';
  const noun = 'the practice problem';
  assert.deepEqual(checkAsks(what, null, false, noun).list, ['Can you give me a hint for the practice problem?', 'Can you say the practice problem another way?', 'Which idea do I need for the practice problem?']);
  const missed = checkAsks(what, { right: false, said: '3', truth: '5' }, false, noun);
  // After a miss the card has a button for a hint, so Claude is asked for something else: an example like it.
  assert.deepEqual(missed.list, [['Why is my answer wrong?', HINT_FIRST], 'Can you show me an example like the practice problem?', 'Which idea do I need for the practice problem?']);
  assert.equal(missed.sealed, true);
  // Without a name, the questions are as before.
  assert.deepEqual(checkAsks(what, null, false).list, ['Can you give me a hint?', 'Can you say the question another way?', 'Which idea do I need here?']);
  for (const q of [...checkAsks(what, null, false, noun).list, ...missed.list].map(words)) assert.match(q, /^[A-Z][^?]{8,58}\?$/, `“${q}” is a whole, short question`);
});

test('content-3: code changed once its exercise is over is code to play with: what it does, or why it prints that once it was run; under the worked solution, whether it is right comes first', () => {
  assert.deepEqual(changedAsks(false, false), CODE_ASKS.play);
  assert.deepEqual(changedAsks(true, false), CODE_ASKS.ran);
  assert.deepEqual(changedAsks(false, true), ['Is my code right?', ...CODE_ASKS.play]);
  assert.deepEqual(changedAsks(true, true), ['Is my code right?', ...CODE_ASKS.ran]);
  // Nothing that takes the code for the one that was marked: that it works, or that a better way to write it is wanted.
  for (const list of [changedAsks(false, false), changedAsks(true, false), changedAsks(false, true), changedAsks(true, true)]) for (const q of CODE_ASKS.right) assert.ok(!list.includes(q), q);
});

test('content-8: the question about a part that could not be shown names it in quotes its title cannot close', () => {
  const [words, more, alone] = unshownAsk([{ title: 'Quicksort “against” merge sort' }]);
  assert.equal(words, 'Can you teach me “Quicksort "against" merge sort”?');
  assert.equal(more, 'It couldn’t be shown on my screen.');
  assert.equal(alone, true, 'it goes without what the student is on');
});

// ---- What teach asks for ------------------------------------------------------------------------------------------

async function teachTool() {
  const [a, b] = InMemoryTransport.createLinkedPair();
  await (await createLearn(hostedStore(), { page: () => '<!doctype html><title>Lesson</title>' })()).connect(a);
  const client = new Client({ name: 'learn-fix-ask-test', version: '0.0.0' });
  await client.connect(b);
  const teach = (await client.listTools()).tools.find((t) => t.name === 'teach');
  await client.close();
  return teach;
}

test('content-6, content-14: teach asks for short summaries and questions, and says what shows before an answer', async () => {
  const teach = await teachTool();
  const line = (re) => teach.description.split('\n').find((l) => re.test(l)) ?? '';
  // What shows from the start, and when a step's own questions show: none of it may give an answer away.
  assert.match(line(/show from the start/), /^- The goal and every step's title and summary show from the start, and a step's "ask" when it opens \(on a quiz, practice or code block, once it is answered\), so none of them may give away the answer to a question the lesson asks\.$/);
  assert.match(line(/^- Give every block a "summary"/), /about 40 characters/);
  assert.match(line(/^- Give every block a "summary"/), /not repeat its title/);
  assert.doesNotMatch(teach.description, /about 80 characters/);
  assert.match(line(/^- Add "ask"/), /about 60 characters, two lines on a button/);

  const blocks = teach.inputSchema.properties.lesson.properties.blocks.items.oneOf;
  assert.match(teach.inputSchema.properties.lesson.properties.blocks.description, /id, title, summary, ask and sources are the same on each as on a note/);
  for (const b of blocks) {
    // One short line each, on the first alone: how to write them is said above, once.
    const { summary, ask } = b.properties;
    if (b !== blocks[0]) {
      assert.deepEqual([summary.description, ask.description], [undefined, undefined]);
      continue;
    }
    assert.match(summary.description, /about 40 characters \(100 at most\)/);
    assert.match(ask.description, /Up to 2 questions .* at most 120 characters each/, 'the limit stays');
    for (const { description } of [summary, ask]) assert.ok(description.length <= 80, description);
  }
  // content-2: another language's notes wait for a prediction too, and the example of one does not answer a predict.
  const code = blocks.find((b) => b.properties.type.const === 'code');
  const also = code.properties.also;
  const differs = also.items.properties.differs;
  assert.match(`${also.description} ${differs.description}`, /predict block.*after the guess/);
  assert.doesNotMatch(differs.description, /in Python it is/, 'the example states no Python output');
});

test('content-6, content-14: the lesson format says the same', () => {
  assert.match(FORMAT, /The goal and every step's title and summary show from the start, and a step's `ask` when it opens \(on a quiz, practice or code block, once it is answered; on flashcards, once the card is turned\), so none of them may give away the answer to a question the lesson asks\./);
  assert.match(FORMAT, /an optional `summary` \(a short line, about 40 characters and at most 100, that says what the step is for without repeating its name/);
  assert.match(FORMAT, /about 60 characters \(at most 120\), two lines on a button/);
  assert.match(FORMAT, /On a predict block they show after the guess too/, 'differs notes wait for the guess');
  assert.doesNotMatch(FORMAT, /about 80 characters/);
});

// ---- The worked examples ------------------------------------------------------------------------------------------

test('content-14: the examples’ summaries are about 40 characters and their questions fit two lines of a button', () => {
  for (const ex of EXAMPLES) {
    for (const b of ex.lesson.blocks) {
      assert.ok(b.summary.length <= 44, `“${b.summary}” (${b.id}, ${ex.lesson.topic}) is ${b.summary.length} characters`);
      const name = new Set(b.title.toLowerCase().match(/[\p{L}\p{N}]+/gu));
      const own = b.summary.toLowerCase().match(/[\p{L}\p{N}]+/gu).filter((w) => w.length > 3 && name.has(w));
      assert.deepEqual(own, [], `“${b.summary}” does not repeat “${b.title}”`);
      for (const q of b.ask ?? []) assert.ok(q.length <= 60, `“${q}” (${b.id}) is ${q.length} characters`);
    }
    assert.deepEqual(checkLesson(ex.lesson, { brief: ex.research }), [], ex.lesson.topic);
  }
});

test('content-6: nothing the quicksort lesson shows before its predict answers it', () => {
  const { goal, blocks } = QUICK.lesson;
  const k = blocks.findIndex((b) => b.type === 'quiz');
  const q = blocks[k].questions[0];
  assert.equal(q.kind, 'predict');
  const right = q.options[q.answer];
  // How many comparisons the same 8 numbers take sorted: the run's In order count.
  assert.match(q.q, /13, 14, 22, 38, 48, 69, 81, 93/);
  assert.equal(right, '28');
  assert.match(q.because, /28/);
  assert.match(q.because, /In order/);
  // On screen before the answer: the goal, every name and summary (the outline, the opening card's list, the Next
  // line), and the steps before it with their own questions. None says how many.
  const shown = [goal, ...blocks.flatMap((b) => [b.title, b.summary]), ...blocks.slice(0, k).flatMap((b) => [b.text ?? '', ...(b.ask ?? [])])];
  for (const text of shown) assert.ok(!new RegExp(`\\b${right}\\b`).test(text), `“${text}” says ${right}`);
  // Its new case for the review is a new size, so the answer cannot come from memory.
  assert.notEqual(q.again.options[q.again.answer], right);
  assert.deepEqual(checkLesson(QUICK.lesson, { brief: QUICK.research }), []);
});

test('LIMITS stay as they were, so no lesson that worked before is refused', () => {
  assert.equal(LIMITS.summary, 100);
  assert.equal(LIMITS.ask, 120);
  assert.equal(LIMITS.asks, 2);
});
