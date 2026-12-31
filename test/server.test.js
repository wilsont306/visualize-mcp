import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';
import { createLearn, pageAddresses, MAX_CALL } from '../src/learn.js';
import { hostedStore } from '../src/store.js';

const SERVER = fileURLToPath(new URL('../src/server.js', import.meta.url));
// The lesson page's address carries a hash of the page, so a host that keeps pages by address fetches a changed one:
// the start of the page's SHA-256, in hex.
const PAGE_URI = /^ui:\/\/learn\/lesson-[0-9a-f]{6,}\.html$/;
// More practice shows on a page of its own, which stays in the chat. Its address carries its hash the same way.
const PRACTICE_URI = /^ui:\/\/learn\/practice-[0-9a-f]{6,}\.html$/;
const names = (uri, html) => createHash('sha256').update(html).digest('hex').startsWith(uri.slice(uri.lastIndexOf('-') + 1, -'.html'.length));
const OLD_URI = 'ui://learn/lesson.html';
const load = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
const BALI = await load('balisong-y2k');
const QUICK = await load('quicksort');
const PY = await load('python-basics');

// Started before any test is there, so that after() can close it even when no test here has the name asked for.
const tmp = await mkdtemp(join(tmpdir(), 'learn-test-'));
const client = new Client({ name: 'learn-test', version: '0.0.0' });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [SERVER], env: { ...getDefaultEnvironment(), TMPDIR: tmp, TEMP: tmp, TMP: tmp, LEARN_DATA_DIR: join(tmp, 'research') } }));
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

test('the tools are research_plan, find_photos, save_research, teach, practice and exam; teach shows the lesson page and practice the practice page', async () => {
  const { tools } = await client.listTools();
  const byName = Object.fromEntries(tools.map((t) => [t.name, t]));
  // One more is for the page alone: a chat keeps it from Claude.
  assert.deepEqual(byName.picture_model._meta.ui, { visibility: ['app'] });
  delete byName.picture_model;
  assert.deepEqual(Object.keys(byName).sort(), ['exam', 'find_photos', 'practice', 'research_plan', 'save_research', 'teach']);
  assert.match(byName.teach._meta.ui.resourceUri, PAGE_URI);
  assert.match(byName.practice._meta.ui.resourceUri, PRACTICE_URI);
  assert.equal(byName.research_plan._meta?.ui, undefined);
  assert.match(client.getInstructions(), /Ask before you tell/);
  assert.match(client.getInstructions(), /research_plan, then your own web search/);
  const { prompts } = await client.listPrompts();
  assert.deepEqual(prompts.map((p) => p.name), ['learn']);
});

test('teach names the lesson page and practice the practice page, each by one address that resources/list lists; the address from before the hash still answers', async () => {
  const { tools } = await client.listTools();
  const showing = Object.fromEntries(tools.filter((t) => t._meta?.ui?.resourceUri).map((t) => [t.name, t]));
  assert.deepEqual(Object.keys(showing).sort(), ['exam', 'practice', 'teach']);
  // The address and the older key some hosts read say the same, on each tool.
  for (const t of Object.values(showing)) assert.equal(t._meta['ui/resourceUri'], t._meta.ui.resourceUri, `one address on ${t.name}`);
  const uri = showing.teach._meta.ui.resourceUri;
  const practice = showing.practice._meta.ui.resourceUri;
  assert.match(uri, PAGE_URI);
  assert.match(practice, PRACTICE_URI);
  const { resources } = await client.listResources();
  assert.deepEqual(resources.map((r) => r.uri).sort(), [uri, practice].sort());
  for (const address of [uri, practice]) {
    const page = await client.readResource({ uri: address });
    assert.equal(page.contents[0].uri, address);
    assert.match(page.contents[0].text, /<title>Lesson<\/title>/);
    assert.ok(names(address, page.contents[0].text), `the hash in ${address} is of the page it serves`);
  }
  // A chat from before the address had a hash asks for the old one, and gets the current page.
  const page = await client.readResource({ uri });
  const old = await client.readResource({ uri: OLD_URI });
  assert.equal(old.contents[0].uri, OLD_URI);
  assert.equal(old.contents[0].text, page.contents[0].text);
  assert.deepEqual(old.contents[0]._meta, page.contents[0]._meta);
});

// Claude opens a view that prefers fullscreen in its side panel, beside the chat, without a click. A later view from
// the same connector that supports fullscreen takes the panel, and the one in it goes back into the conversation.
test('the lesson asks to open beside the chat, on resources/read and resources/list; a practice page stays in the chat', async () => {
  const { tools } = await client.listTools();
  const address = (name) => tools.find((t) => t.name === name)._meta.ui.resourceUri;
  const { resources } = await client.listResources();
  const listed = (uri) => resources.find((r) => r.uri === uri)._meta.ui;
  const read = async (uri) => (await client.readResource({ uri })).contents[0];

  const lesson = await read(address('teach'));
  for (const [where, ui] of [['resources/read', lesson._meta.ui], ['resources/list', listed(address('teach'))]]) {
    assert.equal(ui.preferredDisplayMode, 'fullscreen', `the preference on ${where}`);
    assert.deepEqual(ui.availableDisplayModes, ['inline', 'fullscreen'], `the modes on ${where}`);
  }
  assert.deepEqual(listed(address('teach')), lesson._meta.ui, 'the list says what the page itself says');

  const practice = await read(address('practice'));
  for (const [where, ui] of [['resources/read', practice._meta.ui], ['resources/list', listed(address('practice'))]]) {
    assert.equal('preferredDisplayMode' in ui, false, `no preference on ${where}`);
    assert.deepEqual(ui.availableDisplayModes, ['inline'], `inline only on ${where}`);
  }
  assert.deepEqual(listed(address('practice')), practice._meta.ui);
  // The same page otherwise, asking only for what practice uses: nothing to fetch, no camera, the host's font.
  const { availableDisplayModes: _inline, ...asked } = practice._meta.ui;
  assert.deepEqual(asked, { csp: { connectDomains: [], resourceDomains: ['https://assets.claude.ai'] }, permissions: {}, prefersBorder: false });
  assert.equal(lesson._meta.ui.prefersBorder, false);

  // Each page tells the host the modes its address declares: the page reads them from its <html>.
  const modes = (html) => html.match(/<html[^>]*\sdata-modes="([^"]*)"/)?.[1];
  assert.equal(modes(lesson.text), 'inline fullscreen');
  assert.equal(modes(practice.text), 'inline');
  assert.equal(practice.text, lesson.text.replace('data-modes="inline fullscreen"', 'data-modes="inline"'), 'the same page otherwise');

  // The addresses each page had before answer the same way.
  for (const uri of [OLD_URI, 'ui://learn/lesson-0123456789ab.html']) {
    const earlier = await read(uri);
    assert.equal(earlier.text, lesson.text);
    assert.deepEqual(earlier._meta, lesson._meta, `${uri} asks as the lesson does`);
  }
  const earlier = await read('ui://learn/practice-0123456789ab.html');
  assert.equal(earlier.text, practice.text);
  assert.deepEqual(earlier._meta, practice._meta);
});

// A server built with the page given, on an in-memory link.
async function connectWith(page) {
  const [a, b] = InMemoryTransport.createLinkedPair();
  await (await createLearn(hostedStore(), { page })()).connect(a);
  const c = new Client({ name: 'learn-page-test', version: '0.0.0' });
  await c.connect(b);
  return c;
}
const addressOf = async (c) => (await c.listTools()).tools.find((t) => t.name === 'teach')._meta.ui.resourceUri;

test('a server built with a different page gives the page a different address; the same page, the same address', async () => {
  const one = '<!doctype html><title>Lesson</title><p>one</p>';
  const two = '<!doctype html><title>Lesson</title><p>two</p>';
  const clients = await Promise.all([one, one, two].map((html) => connectWith(() => html)));
  try {
    const [a, b, c] = await Promise.all(clients.map(addressOf));
    assert.match(a, PAGE_URI);
    assert.match(c, PAGE_URI);
    assert.equal(a, b);
    assert.notEqual(a, c);
    assert.equal((await clients[2].readResource({ uri: c })).contents[0].text, two);
    // The practice page's address changes with the page too.
    const practiceOf = async (x) => (await x.listTools()).tools.find((t) => t.name === 'practice')._meta.ui.resourceUri;
    const [pa, pb, pc] = await Promise.all(clients.map(practiceOf));
    assert.match(pa, PRACTICE_URI);
    assert.equal(pa, pb);
    assert.notEqual(pa, pc);
  } finally {
    await Promise.all(clients.map((x) => x.close()));
  }
});

test('the addresses the page had before answer with the current page; other addresses find nothing', async () => {
  const html = '<!doctype html><title>Lesson</title><p>now</p>';
  const c = await connectWith(() => html);
  try {
    // The plain address from before the hash, and an address an earlier deploy gave the page.
    for (const uri of [OLD_URI, 'ui://learn/lesson-0123456789ab.html', 'ui://learn/practice-0123456789ab.html']) {
      const r = await c.readResource({ uri });
      assert.equal(r.contents[0].uri, uri);
      assert.equal(r.contents[0].text, html);
    }
    for (const uri of ['ui://learn/notes.html', 'ui://learn/practice.html', 'ui://learn/practice-xyz.html']) await assert.rejects(c.readResource({ uri }), /not found/i, uri);
  } finally {
    await c.close();
  }
});

test('the page is built once, however many server instances read it', async () => {
  let builds = 0;
  const build = createLearn(hostedStore(), { page: () => (builds++, '<!doctype html><title>Lesson</title>') });
  for (let i = 0; i < 3; i++) {
    const [a, b] = InMemoryTransport.createLinkedPair();
    await (await build()).connect(a);
    const c = new Client({ name: 'learn-page-test', version: '0.0.0' });
    await c.connect(b);
    await c.readResource({ uri: await addressOf(c) });
    await c.close();
  }
  assert.equal(builds, 1);
});

test('the tools’ schemas are turned into JSON once, however many server instances list them', async () => {
  // As the server sends it: in memory, a message is handed over as it is.
  const build = createLearn(hostedStore(), { page: () => '<!doctype html><title>Lesson</title>' });
  const list = async () => {
    const [a, b] = InMemoryTransport.createLinkedPair();
    await (await build()).connect(a);
    const reply = new Promise((resolve) => (b.onmessage = resolve));
    await b.start();
    await b.send({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
    const { result } = await reply;
    await b.close();
    return result.tools.map((t) => t.inputSchema.properties);
  };
  const [first, second] = [await list(), await list()];
  assert.equal(first.length, 6);
  first.forEach((properties, i) => assert.ok(properties && properties === second[i]));
});

test('the lesson page asks for the tracker domains and the camera, and nothing else', async () => {
  const r = await client.readResource({ uri: await addressOf(client) });
  const ui = r.contents[0]._meta.ui;
  assert.deepEqual(ui.csp.connectDomains, ['https://cdn.jsdelivr.net', 'https://storage.googleapis.com']);
  assert.deepEqual(ui.permissions, { camera: {} });
  assert.match(r.contents[0].text, /<title>Lesson<\/title>/);
});

test('research_plan asks a skill for safety advice, and for a pro video if one turns up', async () => {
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

test('a call that is too large is answered with how large one may be and what to do, and the next one is taken', async () => {
  const saved = await call('save_research', QUICK.research);
  const lesson = (length) => ({ research: saved.data.research, lesson: { ...QUICK.lesson, topic: 'x'.repeat(length) } });
  // The rest of the lesson and the call round it take about 10 kB.
  const taken = await call('teach', lesson(MAX_CALL - 20_000));
  assert.match(taken.text, /^Lesson refused\..*\n- topic: must be at most 120 characters/);
  const large = await call('teach', lesson(MAX_CALL));
  assert.equal(large.refused, true);
  assert.match(large.text, /^This call is too large: at most 2 MB\. .*send a shorter one/);
  assert.equal((await call('teach', { research: saved.data.research, lesson: QUICK.lesson })).refused, false);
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
    if (process.platform !== 'win32') assert.equal((await stat(file)).mode & 0o777, 0o600); // Windows has no such bits: there the user's own temporary folder is what is private
    const baked = JSON.parse((await readFile(file, 'utf8')).match(/window\.__PARAMS__ = (\{.*\});<\/script>/)[1]);
    assert.deepEqual(baked.lesson, ex.lesson);
    const { sources, references = [], safety = [] } = ex.research;
    const used = new Set([...ex.lesson.blocks, ...safety].flatMap((b) => b.sources ?? []).concat(references.map((r) => r.source)));
    assert.deepEqual(baked.brief.sources, sources.filter((s) => used.has(s.id)), 'the sources of what the page shows');
    assert.deepEqual(r.data, { file, toClaude: r.text.split('\n')[2], research: id, local: true, ...baked }, 'the result carries what the page shows, for hosts that render it inline, that only this computer has the research, and the file for Claude to hand over');
    assert.equal(baked.brief.facts, undefined, 'the page gets only the sources, references and safety notes');
    assert.doesNotMatch(r.text, /^No "(because|title)"/m, 'the example has a reason on every question and a title on every block');
  });
}

test('teach names the questions with no "because" and the blocks with no title, one line each', async () => {
  const id = (await call('save_research', QUICK.research)).data.research;
  const lesson = structuredClone(QUICK.lesson);
  lesson.blocks.forEach((b, i) => (b.title = `Idea ${i + 1}`));
  const quiz = lesson.blocks.find((b) => b.type === 'quiz');
  const { because: _reason, ...predict } = quiz.questions[0];
  quiz.questions = [
    { ...predict, because: 'With the largest item as the pivot, each split removes only one item.' },
    { kind: 'choice', q: 'Which pivot rule makes a list already in order the slowest case?', options: ['the last item', 'a random item'], answer: 0, why: [null, 'A random pivot is rarely the largest item.'] },
    { kind: 'order', q: 'Put one partition in order.', items: ['Take the last item as the pivot', 'Move the smaller items to its left', 'Put the pivot just after them'] },
    predict,
  ];
  delete lesson.blocks[0].title;
  delete quiz.title;
  lesson.blocks = lesson.blocks.filter((b) => b.type !== 'practice'); // the longer quiz takes its time
  const r = await call('teach', { research: id, lesson });
  assert.equal(r.refused, false, r.text);
  assert.match(r.text, new RegExp(`^No "because" on 2 questions: "${quiz.id}" #2, "${quiz.id}" #4\\. Next time give every choice and predict question one`, 'm'));
  assert.match(r.text, new RegExp(`^No "title" on 2 blocks: "${lesson.blocks[0].id}", "${quiz.id}"\\. Next time give every block a few words`, 'm'));
  assert.equal(r.text.split('\n').filter((line) => /^No "because"/.test(line)).length, 1, 'one line for all of them');
});

test('teach asks for one thing: what is to be sent again has all its remarks mended in that go, and what is fine is not sent again', async () => {
  const id = (await call('save_research', QUICK.research)).data.research;
  const LONG = 'The last card of the row is held up beside every other card of the row in turn, and each one that is smaller moves to the left of the row.';
  const told = async (change) => {
    const lesson = structuredClone(QUICK.lesson);
    delete lesson.keyPoints;
    // A second case turned round: its right answer is a wrong one of its question.
    const [q] = lesson.blocks.find((b) => b.type === 'quiz').questions;
    Object.assign(q, { options: ['More of them', 'Fewer of them'], answer: 0, why: [null, 'Count them once more.'] });
    q.again = { ...q.again, options: q.options, answer: 1, why: ['Count them once more.', null] };
    change(lesson);
    const r = await call('teach', { research: id, lesson });
    assert.equal(r.refused, false, r.text);
    return r.text;
  };
  const hard = (n) => (lesson) => lesson.blocks.unshift(...Array.from({ length: n }, (_, i) => ({ type: 'note', id: `n${i}`, title: `Idea ${i}`, text: `${i + 1}. ${LONG}`, sources: [1] })));
  const AGAIN = /send it again:|call teach once more/;
  const NOT = /don't send it again|fine as it is/;
  // The student will miss a question of a lesson that stays, not of one that is about to be another.
  const TURNED = (then) => new RegExp(`^A wrong answer of "check" #1 is the right one of its "again": .* and may still have the wrong idea\\. ${then} a second case where`, 'm');
  // A hard sentence in a lesson of the right length: for the next one.
  const fine = await told(hard(1));
  assert.match(fine, NOT);
  assert.doesNotMatch(fine, AGAIN);
  assert.match(fine, /^No "keyPoints"\. Next time give the lesson/m);
  assert.match(fine, TURNED('If they missed one of these, ask them why in the chat\\. Next time take'));
  // Too long, with a hard sentence and a remark: one message to act on.
  const long = await told((lesson) => {
    hard(1)(lesson);
    lesson.blocks.push(...['p2', 'p3'].map((id) => ({ ...lesson.blocks.find((b) => b.type === 'practice'), id })));
  });
  assert.match(long, /^It takes about \d+½? min, more than the 12 a lesson may take\. Unless they have begun, cut about \d+½? min and send it again:/m);
  assert.match(long, /^In the same go, say these as to a bright five-year-old/m);
  assert.match(long, /^No "keyPoints"\. Give the lesson/m);
  assert.match(long, TURNED('Take'));
  assert.doesNotMatch(long, NOT);
  assert.doesNotMatch(long, /next time/i);
  // Many hard sentences in one of the right length: once more, for that and the rest.
  const heavy = await told((lesson) => {
    hard(4)(lesson);
    lesson.blocks = lesson.blocks.filter((b) => b.type !== 'practice');
  });
  assert.match(heavy, AGAIN);
  assert.match(heavy, /^No "keyPoints"\. Give the lesson/m);
  assert.match(heavy, TURNED('Take'));
  assert.doesNotMatch(heavy, NOT);
  assert.doesNotMatch(heavy, /next time/i);
});

test('the teach tool asks for lessons that teach', async () => {
  const { tools } = await client.listTools();
  const teach = tools.find((t) => t.name === 'teach').description;
  for (const rule of [
    /write what teaches as for a bright five-year-old: .*captions, hints, every why and because, solutions/i,
    /what asks \(questions, options, problems, code\) stays at the level of the course/i,
    /start from something they have seen or done .*one comparison per idea/i,
    /about twelve words\. Say who does what/,
    /everyday words first, the course's word last, once the idea stands/i,
    /an expert agrees with each sentence.*Leave out no fact, unit or condition/,
    /never talking down/,
    /predict question before the block that shows its answer/,
    /quiz and practice ask only about what an earlier block taught/i,
    /one goal/i,
    /12 minutes at most, or 15 on the student's own notes/,
    /4 to 8 blocks/,
    /one idea and one new word per note/i,
    /last question or problem the goal itself, on a new case/,
    /"title" .*names its idea/,
    /"level"/,
    /"because"/,
    /"again"/,
  ]) assert.match(teach, rule);
  assert.match(client.getInstructions(), /come back/);
});

// Every question and problem takes an "again". Its fields are its question's, which the check holds it to; the schema
// says so in place of listing them a second time.
test('every kind of question and problem takes an "again", and is told what goes in it', async () => {
  const teach = (await client.listTools()).tools.find((t) => t.name === 'teach');
  const blocks = teach.inputSchema.properties.lesson.properties.blocks.items.oneOf;
  const kindsIn = (type, list) => blocks.find((b) => b.properties.type.const === type).properties[list].items.oneOf;
  assert.match(teach.description, /^- Add "again" to questions and problems\b/m);
  for (const { properties: { kind, again } } of [...kindsIn('quiz', 'questions'), ...kindsIn('practice', 'problems')]) {
    assert.match(again?.description ?? '', /new case, for the review: .*same.* without kind and again/, `${kind.const ?? kind.enum}`);
  }
});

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

test('a lesson gets a ready-made picture by its name', async () => {
  const { data } = await call('save_research', QUICK.research);
  const { refused, text, data: taught } = await call('teach', { research: data.research, lesson: { topic: 'The heart', goal: 'Say how blood moves.', blocks: [{ type: 'scene', id: 'heart', title: 'The heart', picture: 'heart' }] } });
  assert.equal(refused, false, text);
  assert.equal(taught.lesson.blocks[0].picture.id, 'heart');
});

test('a Worker is given its pages’ addresses, and works none out at a request', async (t) => {
  const html = '<html data-modes="inline fullscreen">';
  const addresses = await pageAddresses(html);
  assert.ok(names(addresses.lesson, html));
  assert.ok(names(addresses.practice, html.replace('inline fullscreen', 'inline')));
  const digest = t.mock.method(crypto.subtle, 'digest');
  const own = await createLearn(hostedStore(), { page: () => html, addresses })();
  assert.equal(digest.mock.callCount(), 0);
  const [a, b] = InMemoryTransport.createLinkedPair();
  const reader = new Client({ name: 'address-test', version: '0' });
  await Promise.all([own.connect(a), reader.connect(b)]);
  for (const uri of Object.values(addresses)) assert.ok(names(uri, (await reader.readResource({ uri })).contents[0].text));
  await reader.close();
});

test('one refusal names every problem, those the schema sees and those it does not, in the names the model gave', async () => {
  const own = await createLearn(hostedStore(), { page: () => '<html data-modes="inline fullscreen">', fetch: async () => { throw new Error('no network'); } })();
  const [a, b] = InMemoryTransport.createLinkedPair();
  const model = new Client({ name: 'refusal-test', version: '0' });
  await Promise.all([own.connect(a), model.connect(b)]);
  const call = async (name, args) => {
    const r = await model.callTool({ name, arguments: args });
    return { refused: r.isError === true, text: r.content[0].text, data: r.structuredContent };
  };
  const { research: brief, lesson } = JSON.parse(await readFile(new URL('../docs/examples/quicksort.json', import.meta.url), 'utf8'));
  const { summary: _s, ...bad } = structuredClone(brief);
  bad.facts[0].sources = [77];
  const unsaved = (await call('save_research', bad)).text;
  assert.match(unsaved, /summary: Invalid input/);
  assert.match(unsaved, /facts\.0\.sources\.0: 77 is not a source id/);
  const { research } = (await call('save_research', { ...brief, minutes: 1 })).data;

  const { goal: _g, ...wrong } = structuredClone(lesson);
  wrong.blocks[0].note = 'x';
  wrong.foo = 'x';
  wrong.blocks[2].sources = [99];
  wrong.blocks[2].questions[0].answer = 9;
  const said = (await call('teach', { research, lesson: wrong })).text;
  for (const part of [/lesson\.goal: Invalid input/, /lesson\.blocks\.0: Unrecognized key: "note"/, /lesson\.blocks\.2\.sources\.0: 99 is not a source/, /lesson\.blocks\.2\.questions\.0\.answer: must be the index/]) assert.match(said, part);
  assert.equal(said.match(/lesson\.goal/g).length, 1, 'and none twice');
  assert.equal(said.match(/lesson\.blocks\.0:/g).length, 1);
  assert.match(said, /lesson: Unrecognized key: "foo"/);
  assert.doesNotMatch(said, /has fields it does not take/);

  const problem = { kind: 'choice', q: 'Which?', options: ['a', 'b'], answer: 5, why: [null, 'No.'], solution: ['So.'] };
  const set = (await call('practice', { research, title: 'T'.repeat(130), problems: [problem], sources: [9] })).text;
  assert.match(set, /title: must be at most 120/);
  assert.match(set, /problems.0.*answer: must be the index/s);
  assert.doesNotMatch(set, /topic|blocks|lesson/i);
  const drawn = (await call('practice', { research, problems: [{ ...problem, diagram: 'd' }], sources: [1] })).text;
  assert.match(drawn, /problems\.0: Unrecognized key: "diagram", problems\.0\.answer: must be the index of the right option, 0 to 1$/);

  // A lesson of one note has no question to go to, and none to be sure of.
  const note = await call('teach', { research, lesson: { topic: 'Sorting', goal: 'Say what sorting is.', blocks: [{ type: 'note', id: 'n', title: 'In order', text: 'Small ones first.', sources: [1] }] } });
  assert.equal(note.refused, false, note.text);
  assert.doesNotMatch(note.text, /straight to the questions|how sure the student is/);
  assert.match((await call('teach', { research, lesson })).text, /straight to the questions.*asks again what they missed, skipped or were not sure of, then a recap/);
  assert.match((await call('save_research', { ...brief, minutes: 1 })).text, /about 4 minutes, the shortest a lesson can be/);
  await model.close();
});
