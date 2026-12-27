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
import { STEP_ASKS, MOVE_ASKS, UNSHOWN_ASKS, TRIES_ASKS, CARD_ASKS, CODE_ASKS, WHY_ASKS, recapAsks, changedAsks, checkAsks, askList, clip, fenced, sentences, tidy } from '../src/page/asks.js';
import { BLOCK_TYPES } from '../src/lesson/check.js';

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
    assert.equal(blocks.length, 13);
    assert.match(blocks[0].properties.ask.description, /Up to 2 questions .* at most 120 characters each/);
    for (const block of blocks) {
      const { ask } = block.properties;
      assert.equal(ask?.type, 'array', `a ${block.properties.type.const} block takes "ask"`);
      assert.deepEqual([ask.maxItems, ask.items.maxLength], [2, 120]);
      assert.ok(!block.required.includes('ask'), 'and does not need it');
    }
    const l = copy(QUICK.lesson);
    l.blocks[0].ask = DUCK;
    assert.equal(lessonSchema.safeParse(l).success, false, 'a question alone is not a list');
    assert.match(client.getInstructions(), /question about the topic gets a full answer/);

    // Through the tool: a lesson with questions is taught and reaches the page with them; one with too many is refused
    // with the block named.
    const research = (await client.callTool({ name: 'save_research', arguments: QUICK.research })).structuredContent.research;
    const taught = await client.callTool({ name: 'teach', arguments: { research, lesson: QUICK.lesson } });
    assert.notEqual(taught.isError, true, taught.content?.[0]?.text);
    assert.deepEqual(taught.structuredContent.lesson.blocks.map((b) => b.ask), QUICK.lesson.blocks.map((b) => b.ask));
    const many = copy(QUICK.lesson);
    many.blocks[0].ask = [DUCK, 'Why?', 'How?'];
    const refused = await client.callTool({ name: 'teach', arguments: { research, lesson: many } });
    assert.equal(refused.isError, true);
    assert.match(refused.content[0].text, /^- blocks\[0\]\.ask: must have 0 to 2 entries, not 3$/m);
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
  assert.ok(line.split(/(?<=\.)\s/).length <= 2, 'a sentence or two');
  // The lesson's own checks, a hint first: said once, in a line of its own.
  const hint = INSTRUCTIONS.split('\n').find((l) => /one hint/.test(l));
  assert.match(hint, /^- Ask before you tell on what the lesson asks them \(its questions, problems and code exercises\)/);
  assert.match(hint, /or if they ask again\.$/);
});

// ---- What the page offers under Ask ------------------------------------------------------------------------------

const HINT_FIRST = 'A hint first, please.';
// The one wish among the questions, and what goes to the chat with it.
const FIVE = ['Explain it like I’m 5', 'with a new comparison, not one from the lesson.'];
const words = (q) => (Array.isArray(q) ? q[0] : q);

test('a step that teaches offers “Explain it like I’m 5”, and the message asks for just that, with a new comparison', () => {
  const own = ['Why is the sky blue?', 'Why is it red at dusk?'];
  const lists = { ...Object.fromEntries(['note', 'diagram', 'steps', 'cycle', 'compare', 'rig', 'algorithm'].map((k) => [k, STEP_ASKS[k]])), 'a move of the run': MOVE_ASKS };
  for (const [name, list] of Object.entries(lists)) {
    assert.deepEqual(list.filter((q) => words(q) === FIVE[0]), [FIVE], `${name}: once`);
    assert.ok(askList(list, own).some(([w]) => w === FIVE[0]), `${name}: also beside two questions of the lesson's own`);
  }
  assert.equal(sentences('I’m on step 2 of 7, “The push”, in the lesson “Motors”.', ...FIVE), 'I’m on step 2 of 7, “The push”, in the lesson “Motors”. Explain it like I’m 5 with a new comparison, not one from the lesson.');
  assert.doesNotMatch(JSON.stringify([STEP_ASKS, MOVE_ASKS]), /explain this another way|in plain words/, 'and not the same wish in other words too');
});

test('every list the page makes is one to four whole questions, each said once', () => {
  const lists = {
    ...Object.fromEntries(Object.entries(STEP_ASKS).map(([k, v]) => [`a ${k} step`, v])),
    'a move of the run': MOVE_ASKS,
    'a step that could not be shown': UNSHOWN_ASKS,
    ...Object.fromEntries(Object.entries(TRIES_ASKS).map(([k, v]) => [`Try it (${k})`, v])),
    'the recap': recapAsks(false),
    'the recap, with something to put right': recapAsks(true),
    ...Object.fromEntries(Object.entries(CARD_ASKS).map(([k, v]) => [`a flashcard (${k})`, v])),
    ...Object.fromEntries(Object.entries(CODE_ASKS).map(([k, v]) => [`a code exercise (${k})`, v])),
    'code changed once the exercise was over': changedAsks(false, false),
    'code changed once the exercise was over, and run': changedAsks(true, false),
    'code written again under the worked solution': changedAsks(false, true),
    'code written again under the worked solution, and run': changedAsks(true, true),
    ...Object.fromEntries(Object.entries(WHY_ASKS).map(([k, v]) => [`why it printed that (${k})`, v])),
    'a check not answered': checkAsks('The question is “Q”.', null, false).list,
    'a check missed': checkAsks('The question is “Q”.', { right: false, said: 'x', truth: 'y' }, false).list,
    'a check missed, the answer shown': checkAsks('The question is “Q”.', { right: false, said: 'x', truth: 'y' }, true).list,
    'a check right': checkAsks('The question is “Q”.', { right: true, said: 'y', truth: 'y' }, true).list,
    'a check shown before a try': checkAsks('The question is “Q”.', null, true).list,
  };
  for (const [name, list] of Object.entries(lists)) {
    assert.ok(list.length >= 1 && list.length <= 4, `${name}: ${list.length} questions`);
    for (const q of list.filter((x) => words(x) !== FIVE[0])) {
      assert.match(words(q), /^[A-Z][^?]{8,58}\?$/, `${name}: “${words(q)}” is a whole, short question`);
      if (Array.isArray(q)) assert.equal(q[1], HINT_FIRST, `${name}: what goes with “${q[0]}”`);
    }
    assert.equal(new Set(list.map(words)).size, list.length, `${name}: each question once`);
  }
  // A step with nothing to answer falls back on its kind's list; the kinds with an answer (a scene has its picture's question) make their own.
  for (const type of BLOCK_TYPES.filter((t) => !['quiz', 'practice', 'code', 'flashcards', 'scene'].includes(t))) assert.ok(STEP_ASKS[type], `a list for a ${type} step`);
  assert.ok(STEP_ASKS.intro, 'and for the opening card');
  assert.ok(recapAsks(true).includes('Can you go over what I got wrong?') && !recapAsks(false).includes('Can you go over what I got wrong?'));
});

// A comparison may be of the two halves of a process, a cycle has no examples, steps may follow a run, and a model may
// be of a motor. Only steps to do, which end with Try it, can be done right.
test('the page’s questions fit whatever a block of the kind is about', () => {
  const asked = (list) => list.map((q) => (Array.isArray(q) ? q[0] : q)).join(' ');
  assert.doesNotMatch(asked(STEP_ASKS.compare), /\buse\b|example of each/);
  assert.doesNotMatch(asked(STEP_ASKS.cycle), /example/);
  assert.doesNotMatch(asked(STEP_ASKS.steps), /did it right/);
  assert.match(asked(TRIES_ASKS.steps), /did it right/);
  assert.doesNotMatch(asked(STEP_ASKS.rig), /mistake|the move/);
});

test('the list under Ask: the step’s first question, then the lesson’s own, then the step’s others, four at most', () => {
  const own = ['Why is the sky blue?', 'Why is it red at dusk?'];
  assert.deepEqual(askList(['A?', 'B?', 'C?'], own), [['A?', ''], [own[0], ''], [own[1], ''], ['B?', '']]);
  assert.deepEqual(askList(['A?', 'B?', 'C?'], [own[0]]), [['A?', ''], [own[0], ''], ['B?', ''], ['C?', '']]);
  assert.deepEqual(askList(['A?', 'B?', 'C?']), [['A?', ''], ['B?', ''], ['C?', '']], 'no questions from the lesson');
  assert.deepEqual(askList(['A?', 'B?', 'C?'], undefined), [['A?', ''], ['B?', ''], ['C?', '']]);
  assert.deepEqual(askList([['A?', HINT_FIRST], 'B?'], []), [['A?', HINT_FIRST], ['B?', '']], 'what goes with a question stays with it');
  assert.deepEqual(askList(['Can you give me an example?', 'B?'], ['can you give me an example? ', 'L?']), [['Can you give me an example?', ''], ['L?', ''], ['B?', '']], 'the same words show once');
  assert.deepEqual(askList(['A?', 'B?', 'C?', 'D?', 'E?'], own).length, 4);
});

test('a question with an answer to give: a hint first, and the lesson’s own wait, until the answer is on the card', () => {
  const what = 'The question is “Faster or slower?”';
  const todo = checkAsks(what, null, false);
  assert.equal(todo.about, `${what} I haven’t answered it yet.`);
  assert.equal(todo.list[0], 'Can you give me a hint?');
  assert.equal(todo.sealed, true);

  const miss = checkAsks(what, { right: false, said: 'about the same', truth: 'slower' }, false);
  assert.equal(miss.about, `${what} I answered “about the same”, but it wasn’t right.`);
  assert.deepEqual(miss.list[0], ['Why is my answer wrong?', HINT_FIRST]);
  assert.equal(miss.sealed, true);
  assert.ok(!miss.about.includes('slower”'), 'the answer stays out of the message while it is still to give');
  assert.equal(checkAsks(what, { right: false, said: 'faster', truth: 'slower', sure: 'sure' }, false).about, `${what} I answered “faster” and was sure, but it wasn’t right.`);

  const shown = checkAsks(what, { right: false, said: 'about the same', truth: 'slower' }, true);
  assert.equal(shown.about, `${what} I answered “about the same”, but it wasn’t right. The answer was “slower”.`);
  assert.equal(shown.list[0], 'Why is my answer wrong?');
  assert.ok(!shown.sealed);

  const right = checkAsks(what, { right: true, said: 'slower', truth: 'slower' }, true);
  assert.equal(right.about, `${what} I answered “slower” and it was right.`);
  assert.equal(right.list[0], 'Why is that the right answer?');
  assert.ok(!right.sealed);
  // A right guess: the student is asked why it is right, so until they have said it (or skipped it), a hint toward it.
  assert.equal(checkAsks(what, { right: true, said: 'slower', truth: 'slower', sure: 'guess' }, false).about, `${what} I answered “slower” without being sure and it was right. The lesson asks me to say why in my own words first.`);
  assert.equal(checkAsks(what, { right: true, said: 'slower', truth: 'slower', sure: 'guess' }, true).about, `${what} I answered “slower” without being sure and it was right.`);

  // The solution opened before a try; a skip leaves the answer still to give.
  assert.equal(checkAsks(what, { right: false, said: null, truth: null }, true).about, `${what} I saw the answer before I tried it.`);
  assert.equal(checkAsks(what, null, false).sealed, true);
  // A long answer is cut.
  const long = checkAsks(what, { right: false, said: 'x'.repeat(900), truth: 'y'.repeat(900) }, true).about;
  assert.ok(long.length < what.length + 500, `${long.length} characters`);
});

test('a message’s parts: cut to length, code as a block of its own, sentences joined, and tidied as Claude takes it', () => {
  assert.equal(clip('  short  ', 10), 'short');
  assert.equal(clip('x'.repeat(50), 10), `${'x'.repeat(9)}…`);
  assert.equal(clip('word '.repeat(10), 11), 'word word…', 'no space before the mark');
  assert.equal(clip('It blocks one step so that the molecules pile up', 30), 'It blocks one step so that…', 'no half of a word');
  assert.equal(clip('It blocks one step so that the molecules pile up', 27), 'It blocks one step so that…', 'a word that just fits stays');
  assert.equal(clip(`a ${'x'.repeat(50)}`, 20), `a ${'x'.repeat(17)}…`, 'but of a name as long as that, what fits');
  assert.equal(clip(`${'x'.repeat(8)}😀tail`, 10), `${'x'.repeat(8)}…`, 'not half a character');
  assert.equal(fenced('print(1)\n', 100, 'python'), '\n```python\nprint(1)\n```\n');
  assert.equal(fenced('', 100), '\n```\n(nothing)\n```\n');
  assert.equal(fenced('x'.repeat(300), 100).length, '\n```\n'.length + 100 + '\n```\n'.length + '(This is only the start. There is more.)\n'.length, 'cut, and a line says so');
  assert.equal(sentences('I’m on step 1.', '', 'The question is “Q”.', null, 'Why?', undefined), 'I’m on step 1. The question is “Q”. Why?');
  assert.equal(sentences('Here is my code:\n```\nx\n```\n', 'Why?'), 'Here is my code:\n```\nx\n```\nWhy?', 'no space after a line break');
  assert.equal(tidy('a\r\nb\rc'), 'a\nb\nc');
  assert.equal(tidy(`a${'\n'.repeat(9)}b`), 'a\n\n\nb', 'three line breaks at most');
  assert.equal(tidy(`a${' '.repeat(100)}b${'\t'.repeat(70)}c`), `a${' '.repeat(64)}b${'\t'.repeat(64)}c`, '64 spaces or tabs at most');
  assert.equal(tidy('so\u00ADft ze\u200Bro jo\u2060in bo\uFEFFm'), 'soft zero join bom', 'no invisible characters');
  assert.equal(tidy('نمی\u200Cخواهم 👨\u200D👩\u200D👧'), 'نمی\u200Cخواهم 👨\u200D👩\u200D👧', 'joiners a script or an emoji needs stay');
});
