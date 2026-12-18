import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';

const SERVER = fileURLToPath(new URL('../src/server.js', import.meta.url));
const load = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
const BALI = await load('balisong-y2k');
const QUICK = await load('quicksort');
const PY = await load('python-basics');

let client;
let tmp;
before(async () => {
  tmp = await mkdtemp(join(tmpdir(), 'learn-test-'));
  client = new Client({ name: 'learn-test', version: '0.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [SERVER], env: { ...getDefaultEnvironment(), TMPDIR: tmp } }));
});
after(async () => {
  await client.close();
  await rm(tmp, { recursive: true, force: true });
});

async function call(name, args) {
  try {
    const r = await client.callTool({ name, arguments: args });
    return { refused: r.isError === true, text: r.content.map((c) => c.text).join('\n'), data: r.structuredContent };
  } catch (err) {
    return { refused: true, text: String(err.message) };
  }
}

test('the tools are research_plan, save_research, teach and practice; teach and practice show the lesson page', async () => {
  const { tools } = await client.listTools();
  const byName = Object.fromEntries(tools.map((t) => [t.name, t]));
  assert.deepEqual(Object.keys(byName).sort(), ['practice', 'research_plan', 'save_research', 'teach']);
  assert.equal(byName.teach._meta.ui.resourceUri, 'ui://learn/lesson.html');
  assert.equal(byName.practice._meta.ui.resourceUri, 'ui://learn/lesson.html');
  assert.equal(byName.research_plan._meta?.ui, undefined);
  assert.match(client.getInstructions(), /Ask before you tell/);
  assert.match(client.getInstructions(), /research_plan, then your own web search/);
  const { prompts } = await client.listPrompts();
  assert.deepEqual(prompts.map((p) => p.name), ['learn']);
});

test('the lesson page asks for the tracker domains and the camera, and nothing else', async () => {
  const r = await client.readResource({ uri: 'ui://learn/lesson.html' });
  const ui = r.contents[0]._meta.ui;
  assert.deepEqual(ui.csp.connectDomains, ['https://cdn.jsdelivr.net', 'https://storage.googleapis.com']);
  assert.deepEqual(ui.permissions, { camera: {} });
  assert.match(r.contents[0].text, /<title>Lesson<\/title>/);
});

test('research_plan asks a skill for pro footage and safety', async () => {
  const r = await call('research_plan', { topic: 'Balisong Y2K rollover', kind: 'skill' });
  assert.match(r.text, /professional or expert video/);
  assert.match(r.text, /safety/i);
  assert.match(r.text, /save_research/);
});

test('teach refuses a lesson without saved research', async () => {
  const r = await call('teach', { research: 'r-00000000', lesson: QUICK.lesson });
  assert.equal(r.refused, true);
  assert.match(r.text, /Research comes first/);
});

test('research is refused with every problem listed', async () => {
  const brief = structuredClone(BALI.research);
  brief.facts[0].sources = [99];
  delete brief.safety;
  const r = await call('save_research', brief);
  assert.equal(r.refused, true);
  assert.match(r.text, /99 is not a source id/);
  assert.match(r.text, /safety/);
});

for (const [name, ex] of [['balisong', BALI], ['quicksort', QUICK], ['python', PY]]) {
  test(`${name}: research, then a lesson built from it, written to a private file`, async () => {
    const saved = await call('save_research', ex.research);
    assert.equal(saved.refused, false, saved.text);
    const id = saved.data.research;
    assert.match(id, /^r-[0-9a-f]{24}$/);
    const r = await call('teach', { research: id, lesson: ex.lesson });
    assert.equal(r.refused, false, r.text);
    const file = r.text.match(/^File: (.+)$/m)[1];
    assert.equal(dirname(dirname(file)), tmp);
    assert.equal((await stat(file)).mode & 0o777, 0o600);
    const baked = JSON.parse((await readFile(file, 'utf8')).match(/window\.__PARAMS__ = (\{.*\});<\/script>/)[1]);
    assert.deepEqual(baked.lesson, ex.lesson);
    assert.deepEqual(baked.brief.sources, ex.research.sources);
    assert.deepEqual(r.data, baked, 'the result carries what the page shows, for hosts that render it inline');
    assert.equal(baked.brief.facts, undefined, 'the page gets only the sources, references and safety notes');
  });
}

test('practice sets new problems from saved research, and refuses copies of its examples', async () => {
  const brief = { ...structuredClone(QUICK.research), examples: [{ text: 'Count the comparisons Lomuto quicksort makes on the sorted array [1, 2, 3, 4].', source: 2 }] };
  const id = (await call('save_research', brief)).data.research;
  const fresh = { kind: 'number', q: 'A coach lines up 5 runners already sorted by time and partitions them with the slowest as the pivot, again and again. How many comparisons with a pivot in all?', answer: 10, solution: ['4 + 3 + 2 + 1 = 10.'] };
  const ok = await call('practice', { research: id, problems: [fresh], sources: [2] });
  assert.equal(ok.refused, false, ok.text);
  const copied = await call('practice', { research: id, problems: [{ ...fresh, q: 'Count the comparisons Lomuto quicksort makes on the sorted array [1, 2, 3, 4].' }], sources: [2] });
  assert.equal(copied.refused, true);
  assert.match(copied.text, /copies an exercise from source 2/);
});

test('a lesson breaking the rules is refused with every problem listed', async () => {
  const id = (await call('save_research', QUICK.research)).data.research;
  const lesson = structuredClone(QUICK.lesson);
  lesson.blocks[0].sources = [77];
  lesson.blocks[1].input = [500];
  const r = await call('teach', { research: id, lesson });
  assert.equal(r.refused, true);
  assert.match(r.text, /77 is not a source/);
  assert.match(r.text, /input/);
});
