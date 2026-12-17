import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';
import { checkLesson, LIMITS } from '../src/lesson/check.js';
import { buildLesson } from '../src/page.js';

const SERVER = fileURLToPath(new URL('../src/server.js', import.meta.url));
const YOYO = JSON.parse(await readFile(new URL('../docs/examples/yoyo-sleeper.json', import.meta.url), 'utf8'));
const copy = () => structuredClone(YOYO);

// A lesson with one of each block, small.
const ALL = {
  topic: 'Butterflies',
  goal: 'Name the stages of a butterfly’s life.',
  blocks: [
    { type: 'diagram', id: 'wing', view: [60, 40], shapes: [{ id: 'fore', kind: 'region', points: [[5, 5], [30, 5], [25, 20]] }, { id: 'hind', kind: 'ellipse', at: [20, 30], r: [10, 6], style: 'shaded' }], labels: [{ on: 'fore', text: 'forewing' }, { on: 'hind', text: 'hindwing', side: 'below' }] },
    { type: 'cycle', id: 'life', loop: true, stages: [{ name: 'Egg', text: 'Laid on a leaf' }, { name: 'Caterpillar', text: 'Eats and grows' }, { name: 'Adult', text: 'Flies and mates', diagram: 'wing', highlight: ['fore'] }] },
    { type: 'compare', id: 'vs', columns: ['Butterfly', 'Moth'], rows: [{ aspect: 'Antennae', cells: ['Clubbed', 'Feathery'] }] },
    { type: 'note', id: 'n', text: 'Moths and butterflies are both Lepidoptera.' },
    { type: 'simulation', id: 'sim', template: 'pendulum', params: { length: 1 } },
  ],
};

test('the worked yo-yo example and a lesson with every other block pass', () => {
  assert.deepEqual(checkLesson(YOYO), []);
  assert.deepEqual(checkLesson(ALL), []);
});

const CASES = [
  ['a highlight of a shape that is not there', (l) => (l.blocks[1].items[0].highlight = ['nope']), /items\[0\]\.highlight\[0\]: "nope" is not a shape/],
  ['an answer past the options', (l) => (l.blocks[3].questions[0].answer = 3), /questions\[0\]\.answer: must be the index/],
  ['a why for the right option', (l) => (l.blocks[3].questions[0].why[1] = 'because'), /why\[1\]: must be null/],
  ['a why missing for a wrong option', (l) => (l.blocks[3].questions[0].why[0] = null), /why\[0\]: must be some text/],
  ['a shape outside the view', (l) => (l.blocks[0].shapes[3].r = 50), /shapes\[3\]: goes outside/],
  ['two blocks with one id', (l) => (l.blocks[2].id = 'how'), /blocks\[2\]\.id: "how" is used/],
  ['a label target with no label', (l) => l.blocks[3].questions[3].targets.push('half') && (l.blocks[0].labels = l.blocks[0].labels.filter((x) => x.on !== 'half')), /"half" has no label/],
  ['a steps block naming a missing diagram', (l) => (l.blocks[1].diagram = 'gone'), /"gone" is not a diagram/],
  ['a field the format does not have', (l) => (l.blocks[2].cards[0].hint = 'x'), /has fields it does not take: hint/],
  ['too many blocks', (l) => (l.blocks = Array.from({ length: LIMITS.blocks + 1 }, (_, i) => ({ type: 'note', id: `n${i}`, text: 'x' }))), /blocks: must have 1 to 12/],
  ['an order question with repeats', (l) => (l.blocks[3].questions[2].items[1] = l.blocks[3].questions[2].items[0]), /items: must all be different/],
];
for (const [name, breakIt, message] of CASES) {
  test(`refused: ${name}`, () => {
    const l = copy();
    breakIt(l);
    const problems = checkLesson(l);
    assert.ok(problems.some((p) => message.test(p)), problems.join('\n'));
  });
}

test('a lesson that is not an object is refused, not thrown on', () => {
  for (const bad of [null, 3, 'x', [], { topic: 'x', goal: 'y', blocks: [null, 7, { type: 'quiz', id: 'q', questions: [null] }] }]) {
    assert.ok(checkLesson(bad).length > 0);
  }
});

test('simulation blocks are checked by the callback given', () => {
  const seen = [];
  checkLesson(ALL, { checkSimulation: (t, p) => (seen.push([t, p]), ['too long']) });
  assert.deepEqual(seen, [['pendulum', { length: 1 }]]);
  assert.ok(checkLesson(ALL, { checkSimulation: () => ['too long'] }).includes('blocks[4]: too long'));
});

test('the lesson page bakes the lesson in and inlines no template physics', async () => {
  const html = await buildLesson(YOYO);
  assert.match(html, /window\.__PARAMS__ = \{"topic":"Yo-yo: the sleeper"/);
  assert.doesNotMatch(html, /templates\/pendulum/);
  assert.doesNotMatch(html, /<!--(PARAMS|MODULES|TOKENS)-->/);
});

// ---- Through the server ------------------------------------------------------------------------------------------

let client;
let tmp;
before(async () => {
  tmp = await mkdtemp(join(tmpdir(), 'visualize-teach-'));
  client = new Client({ name: 'teach-test', version: '0.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [SERVER], env: { ...getDefaultEnvironment(), TMPDIR: tmp } }));
});
after(async () => {
  await client.close();
  await rm(tmp, { recursive: true, force: true });
});

async function teach(args) {
  try {
    const r = await client.callTool({ name: 'teach', arguments: args });
    return { refused: r.isError === true, text: r.content.map((c) => c.text).join('\n') };
  } catch (err) {
    return { refused: true, text: String(err.message) };
  }
}

test('teach is listed with the lesson page', async () => {
  const { tools } = await client.listTools();
  const tool = tools.find((t) => t.name === 'teach');
  assert.ok(tool);
  assert.equal(tool._meta.ui.resourceUri, 'ui://visualize/lesson.html');
  assert.deepEqual(tool.inputSchema.required.sort(), ['blocks', 'goal', 'topic']);
});

test('teach writes a lesson file with the lesson baked in', async () => {
  const r = await teach(YOYO);
  assert.equal(r.refused, false, r.text);
  const file = r.text.match(/^File: (.+)$/m)?.[1];
  const html = await readFile(file, 'utf8');
  assert.deepEqual(JSON.parse(html.match(/window\.__PARAMS__ = (\{.*\});<\/script>/)[1]), YOYO);
  assert.match(r.text, /marks 4 quiz questions and deals 3 flashcards/);
});

test('teach refuses a broken lesson with every problem listed', async () => {
  const l = copy();
  l.blocks[1].items[0].highlight = ['nope'];
  l.blocks[3].questions[0].answer = 9;
  const r = await teach(l);
  assert.equal(r.refused, true);
  assert.match(r.text, /Lesson refused/);
  assert.match(r.text, /"nope" is not a shape/);
  assert.match(r.text, /answer: must be the index/);
});

test('teach checks a simulation block as visualize would', async () => {
  assert.equal((await teach(ALL)).refused, false);
  const bad = structuredClone(ALL);
  bad.blocks[4].params.length = 999;
  assert.match((await teach(bad)).text, /blocks\[4\]: length must be between/);
  bad.blocks[4].template = 'trebuchet';
  assert.match((await teach(bad)).text, /"trebuchet" is not a visualize template/);
});
