// A block's "summary": one line that says what the step is for, shown under its name in the outline of steps. It is
// optional. The server checks it strictly; the page drops one it can't read and keeps the block.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';
import { checkLesson, readLesson, lessonNotes, LIMITS, BLOCK_TYPES } from '../src/lesson/check.js';
import { lessonSchema } from '../src/lesson/schema.js';

const load = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
const EXAMPLES = [await load('balisong-y2k'), await load('quicksort'), await load('python-basics')];
const QUICK = EXAMPLES[1];
const LINE = 'Guess first. What does a sorted list do?';

// The server itself, as a chat reaches it, for the tool's words and its input schema. Started before any test is there, so
// that after() can close it even when no test here has the name asked for.
const tmp = await mkdtemp(join(tmpdir(), 'learn-summary-'));
const client = new Client({ name: 'learn-summary-test', version: '0.0.0' });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL('../src/server.js', import.meta.url))], env: { ...getDefaultEnvironment(), TMPDIR: tmp, TEMP: tmp, TMP: tmp, LEARN_DATA_DIR: join(tmp, 'research') } }));
after(async () => {
  await client.close();
  await rm(tmp, { recursive: true, force: true });
});

// The same lesson with this summary on every block, or with none (undefined).
const withSummary = (lesson, summary) => ({ ...lesson, blocks: lesson.blocks.map(({ summary: _own, ...b }) => (summary === undefined ? b : { ...b, summary })) });
const at = (i, re) => new RegExp(`^blocks\\[${i}\\]\\.summary: ${re.source}`);

test('every kind of block takes a summary: the server passes it, and the page reads it as it is', () => {
  const kinds = new Set();
  for (const ex of EXAMPLES) {
    const lesson = withSummary(ex.lesson, LINE);
    for (const b of lesson.blocks) kinds.add(b.type);
    assert.deepEqual(checkLesson(lesson, { brief: ex.research }), [], ex.lesson.topic);
    assert.equal(lessonSchema.safeParse(lesson).success, true, `the schema takes it: ${ex.lesson.topic}`);
    const r = readLesson(lesson, { brief: ex.research });
    assert.deepEqual(r.problems, []);
    assert.deepEqual(r.lesson, lesson);
  }
  assert.deepEqual([...kinds].sort(), BLOCK_TYPES.filter((type) => type !== 'scene').sort(), 'the examples have every kind of block between them, but the scene, which test/scene-stock.test.js has');
  // As long as the limit allows, and no longer.
  const full = withSummary(QUICK.lesson, 'x'.repeat(LIMITS.summary));
  assert.deepEqual(checkLesson(full, { brief: QUICK.research }), []);
});

test('a lesson with no summaries is taken as before, with nothing said about them', () => {
  for (const ex of EXAMPLES) {
    const lesson = withSummary(ex.lesson, undefined);
    assert.ok(lesson.blocks.every((b) => !('summary' in b)));
    assert.deepEqual(checkLesson(lesson, { brief: ex.research }), [], ex.lesson.topic);
    assert.equal(lessonSchema.safeParse(lesson).success, true);
    assert.deepEqual(readLesson(lesson, { brief: ex.research }).lesson, lesson);
    assert.deepEqual(lessonNotes(lesson), [], 'teach does not ask for them in its result');
  }
});

const BAD = [
  ['a number', 42, /must be some text/],
  ['a list', ['Guess first'], /must be some text/],
  ['empty', '  ', /must be some text/],
  ['too long', 'x'.repeat(LIMITS.summary + 1), new RegExp(`must be at most ${LIMITS.summary} characters, not ${LIMITS.summary + 1}`)],
];
for (const [what, value, re] of BAD) {
  test(`a summary that is ${what} is refused by the server, and dropped by the page, which keeps the block`, () => {
    for (const ex of EXAMPLES) {
      const lesson = withSummary(ex.lesson, LINE);
      const k = lesson.blocks.length - 1;
      lesson.blocks[0].summary = value;
      lesson.blocks[k].summary = value;
      const given = structuredClone(lesson);
      const strict = checkLesson(lesson, { brief: ex.research });
      for (const i of new Set([0, k])) assert.ok(strict.some((p) => at(i, re).test(p)), strict.join('\n') || '(no problems)');
      assert.equal(strict.length, new Set([0, k]).size, 'nothing else is wrong with it');
      // The page: every block stays, the two without the summary it can't read; the model still hears why.
      const r = readLesson(lesson, { brief: ex.research });
      assert.deepEqual(r.leftOut, [], 'nothing is left out');
      assert.deepEqual(r.lesson.blocks, lesson.blocks.map(({ summary, ...b }, i) => (i === 0 || i === k ? b : { ...b, summary })));
      assert.ok(r.problems.some((p) => at(0, re).test(p)), r.problems.join('\n'));
      assert.deepEqual(lesson, given, 'the lesson given is not changed');
    }
  });
}

test('the schema takes text only', () => {
  for (const value of [42, ['Guess first'], null]) {
    const lesson = withSummary(QUICK.lesson, LINE);
    lesson.blocks[0].summary = value;
    assert.equal(lessonSchema.safeParse(lesson).success, false, JSON.stringify(value));
  }
});

test('a block with a problem of its own is still left out, whatever its summary says', () => {
  const lesson = withSummary(QUICK.lesson, LINE);
  lesson.blocks[0].text = '';
  const r = readLesson(lesson, { brief: QUICK.research });
  assert.ok(!r.lesson.blocks.some((b) => b.id === QUICK.lesson.blocks[0].id));
  assert.deepEqual(r.leftOut, [{ where: 'blocks[0]', part: 'block', title: QUICK.lesson.blocks[0].title, at: 0 }]);
});

test('the examples give every block a summary: one line, about 80 characters at most, that is not its title again', () => {
  for (const ex of EXAMPLES) {
    for (const b of ex.lesson.blocks) {
      assert.equal(typeof b.summary, 'string', `"${b.id}" in ${ex.lesson.topic} has a summary`);
      assert.ok(b.summary.length <= 80, `"${b.id}": ${b.summary.length} characters`);
      assert.doesNotMatch(b.summary, /\n/);
      assert.notEqual(b.summary.toLowerCase(), b.title.toLowerCase());
    }
  }
});

test('teach asks for a summary on every block, and its schema has one on every kind', async () => {
  const teach = (await client.listTools()).tools.find((t) => t.name === 'teach');
  assert.match(teach.description, /^- Give every block a "summary"/m);
  const blocks = teach.inputSchema.properties.lesson.properties.blocks.items.oneOf;
  assert.equal(blocks.length, BLOCK_TYPES.length);
  for (const b of blocks) {
    assert.equal(b.properties.summary?.type, 'string', `${b.properties.type.const} takes a summary`);
    assert.equal(b.properties.summary.maxLength, LIMITS.summary, 'which names its limit');
    assert.ok(!b.required.includes('summary'), 'and does not need one');
  }
});

test('teach takes a lesson with summaries and refuses one whose summary is too long, naming it', async () => {
  const call = async (args) => {
    const r = await client.callTool({ name: 'teach', arguments: args });
    return { refused: r.isError === true, text: r.content.map((c) => c.text).join('\n'), data: r.structuredContent };
  };
  const saved = await client.callTool({ name: 'save_research', arguments: QUICK.research });
  const research = saved.structuredContent.research;
  const lesson = withSummary(QUICK.lesson, LINE);
  const ok = await call({ research, lesson });
  assert.equal(ok.refused, false, ok.text);
  assert.deepEqual(ok.data.lesson.blocks.map((b) => b.summary), lesson.blocks.map(() => LINE), 'the page gets them');
  lesson.blocks[2].summary = 'x'.repeat(LIMITS.summary + 1);
  const long = await call({ research, lesson });
  assert.equal(long.refused, true);
  assert.match(long.text, new RegExp(`^- blocks\\[2\\]\\.summary: must be at most ${LIMITS.summary} characters`, 'm'));
});
