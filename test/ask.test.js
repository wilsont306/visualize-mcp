// Questions to ask at a step: a block's optional "ask" (strict on the server, lenient on the page), what the page
// offers under Ask for each kind of step, and what teach and the tutor instructions say about them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { checkLesson, readLesson, LIMITS } from '../src/lesson/check.js';
import { lessonSchema } from '../src/lesson/schema.js';
import { createLearn, INSTRUCTIONS } from '../src/learn.js';
import { hostedStore } from '../src/store.js';

const load = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
const BALI = await load('balisong-y2k');
const QUICK = await load('quicksort');
const PY = await load('python-basics');
const copy = (x) => structuredClone(x);
const check = (lesson, ex = QUICK) => checkLesson(lesson, { brief: ex.research });
const DUCK = 'Why does the duckling follow the first thing it sees?';

// ---- The field --------------------------------------------------------------------------------------------------

test('every kind of block may have "ask": up to 2 questions of at most 120 characters', () => {
  assert.equal(LIMITS.asks, 2);
  assert.equal(LIMITS.ask, 120);
  for (const ex of [BALI, QUICK, PY]) {
    const l = copy(ex.lesson);
    l.blocks.forEach((b, i) => (b.ask = i % 2 ? [DUCK] : [DUCK, 'x'.repeat(120)]));
    assert.deepEqual(check(l, ex), [], ex.lesson.topic);
    assert.equal(lessonSchema.safeParse(l).success, true, `teach's input takes it: ${ex.lesson.topic}`);
  }
  const none = copy(QUICK.lesson);
  none.blocks[0].ask = [];
  assert.deepEqual(check(none), [], 'an empty list is no questions');
});

test('a lesson with no "ask" anywhere is still taken', () => {
  for (const ex of [BALI, QUICK, PY]) {
    const l = copy(ex.lesson);
    for (const b of l.blocks) delete b.ask;
    assert.deepEqual(check(l, ex), [], ex.lesson.topic);
  }
});

const BAD = [
  ['a wrong type', DUCK, /^blocks\[0\]\.ask: must be a list of 0 to 2$/],
  ['too many', [DUCK, 'Why?', 'How?'], /^blocks\[0\]\.ask: must have 0 to 2 entries, not 3$/],
  ['an over-long one', [DUCK, 'x'.repeat(121)], /^blocks\[0\]\.ask\[1\]: must be at most 120 characters, not 121$/],
  ['one that is not text', [7], /^blocks\[0\]\.ask\[0\]: must be some text$/],
  ['an empty one', ['  '], /^blocks\[0\]\.ask\[0\]: must be some text$/],
];
for (const [name, ask, re] of BAD) {
  test(`lesson refused: an "ask" with ${name}`, () => {
    const l = copy(QUICK.lesson);
    l.blocks[0].ask = ask;
    const problems = check(l);
    assert.equal(problems.length, 1, problems.join('\n'));
    assert.match(problems[0], re);
  });
}

test('the page drops an "ask" it cannot read and shows the block without it; the lesson given is not changed', () => {
  for (const [name, ask, re] of BAD) {
    const l = copy(QUICK.lesson);
    l.blocks[0].ask = ask;
    l.blocks[2].ask = [DUCK];
    const given = copy(l);
    const r = readLesson(l, { brief: QUICK.research });
    assert.deepEqual(r.leftOut, [], `${name}: nothing is left out`);
    const { ask: _dropped, ...block } = l.blocks[0];
    assert.deepEqual(r.lesson.blocks[0], block, `${name}: the block is shown without it`);
    assert.deepEqual(r.lesson.blocks.slice(1), l.blocks.slice(1), `${name}: the rest as given, a good "ask" kept`);
    assert.match(r.problems.join('\n'), re, name);
    assert.deepEqual(l, given, name);
  }
});

test('an "ask" reads as it is', () => {
  const l = copy(BALI.lesson);
  l.blocks.forEach((b) => (b.ask = [DUCK]));
  const r = readLesson(l, { brief: BALI.research });
  assert.deepEqual(r.lesson, l);
  assert.deepEqual(r.problems, []);
});

test('teach asks for them: its description in a sentence, and its input schema on every kind of block', async () => {
  const [a, b] = InMemoryTransport.createLinkedPair();
  await (await createLearn(hostedStore(), { page: () => '<!doctype html><title>Lesson</title>' })()).connect(a);
  const client = new Client({ name: 'learn-ask-test', version: '0.0.0' });
  await client.connect(b);
  try {
    const teach = (await client.listTools()).tools.find((t) => t.name === 'teach');
    assert.match(teach.description, /^- Add "ask" to the blocks where a curious student would wonder something: up to 2 questions\b.*not every block needs one\.$/m);
    const blocks = teach.inputSchema.properties.lesson.properties.blocks.items.oneOf;
    assert.equal(blocks.length, 12);
    for (const block of blocks) {
      const { ask } = block.properties;
      assert.equal(ask?.type, 'array', `a ${block.properties.type.const} block takes "ask"`);
      assert.match(ask.description, /Up to 2 questions .* at most 120 characters/);
      assert.ok(!block.required.includes('ask'), 'and does not need it');
    }
    const l = copy(QUICK.lesson);
    l.blocks[0].ask = DUCK;
    assert.equal(lessonSchema.safeParse(l).success, false, 'a question alone is not a list');
    assert.match(client.getInstructions(), /question about the topic gets a full answer/);
  } finally {
    await client.close();
  }
});

// ---- The worked examples ----------------------------------------------------------------------------------------

test('the worked examples give questions on some steps, not all, within the limits', () => {
  for (const ex of [BALI, QUICK, PY]) {
    const asked = ex.lesson.blocks.filter((b) => b.ask);
    assert.ok(asked.length >= 2, `${ex.lesson.topic}: questions on a few steps`);
    assert.ok(asked.length < ex.lesson.blocks.length, `${ex.lesson.topic}: not every step needs one`);
    for (const b of asked) {
      assert.ok(b.ask.length >= 1 && b.ask.length <= LIMITS.asks, `${b.id}: 1 or 2`);
      for (const q of b.ask) {
        assert.ok(q.length <= LIMITS.ask, `${b.id}: “${q}” is ${q.length} characters`);
        assert.match(q, /\?$/, `${b.id}: “${q}” is a question`);
      }
    }
    assert.deepEqual(check(ex.lesson, ex), []);
  }
});

// ---- What the model is told -------------------------------------------------------------------------------------

test('the tutor instructions: a question about the topic gets a full answer, and the lesson’s own checks a hint first', () => {
  const line = INSTRUCTIONS.split('\n').find((l) => /question about the topic/.test(l));
  assert.match(line, /^- A question about the topic gets a full answer\b/);
  assert.match(line, /from the lesson's Ask list or typed in the chat/);
  assert.match(line, /is not a request for the answer to something the lesson asks them/);
  assert.match(line, /keep to a hint first\.$/);
  assert.ok(line.split(/(?<=\.)\s/).length <= 2, 'a sentence or two');
  assert.match(INSTRUCTIONS, /Ask before you tell/, 'the rest stays');
});
