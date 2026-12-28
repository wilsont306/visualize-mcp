// A lesson's link: what is kept of a lesson until its student opens it, the page they get then, and what Claude is told of it. Who
// may open a lesson is in accounts.test.js. The server is the Worker's own, run in Node (page-tests/stand-ins.js).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { createLearn, INSTRUCTIONS } from '../src/learn.js';
import { buildLesson } from '../src/page.js';
import { readModels } from '../src/pictures.js';
import { localStore } from '../src/store.js';
import { pendingLessons } from '../worker/pending.js';
import { bakedIn, BUILT, claude, googleStandIn, load, neonStandIn, served, settingsFor, visitor } from '../page-tests/stand-ins.js';

const [QUICK, TEST, LEAF] = [await load('quicksort'), await load('photosynthesis-test'), await load('photosynthesis-notes')];
const PROBLEMS = { problems: [{ kind: 'number', q: 'How many are 2 loops and 3 more?', answer: 5, solution: ['2 + 3 = 5'] }], sources: [1] };
const PAGE = BUILT.LESSON_PAGE;
const HEART = { topic: 'The heart', goal: 'Say how blood moves.', blocks: [{ type: 'scene', id: 'heart', title: 'The heart', picture: 'heart' }] };

const [neon, google] = await Promise.all([neonStandIn(), googleStandIn()]);
const settings = settingsFor(neon, google);
after(() => Promise.all([neon.close(), google.close()]));

// The server with accounts. get asks it for an address as a student who is signed in, and call and taught are Claude's.
async function serve(more) {
  const server = served(settings, more);
  const tutor = await claude(server);
  const student = visitor(server, google);
  await student.signIn('100000000000000000001');
  return { ...server, get: student.ask, call: tutor.call, taught: (lesson = QUICK.lesson) => tutor.taught({ research: QUICK.research, lesson }), close: tutor.close };
}
const wordsOf = (what, link) =>
  `Give the student this link in every reply that brings a ${what}, in plain sentences such as "If you don't see the ${what} here, open it at ${link}. You sign in with Google the first time, and then it is yours to keep." It waits there for one day, and once they open it, it stays with their other lessons at https://learn.example.com/lessons. You can't see whether the ${what} opened, so don't say that it did. Nothing they do at the link comes to you, no question and no answer, so ask them how it went. If they can't see it, give the link again. If they can't or won't sign in, or the link doesn't open, go through it with them in the chat, and don't build the ${what} again as a page or an artifact of your own. Don't ask in the chat what the ${what} is about to ask.`;

// ---- The link and its page ----------------------------------------------------------------------------------------

test('teach, practice and exam each give a link of their own, and its page has that lesson and nothing more of the research', async () => {
  const { get, call, close } = await serve();
  try {
    const { data: { research } } = await call('save_research', LEAF.research);
    const made = [
      ['lesson', await call('teach', { research, lesson: LEAF.lesson })],
      ['practice set', await call('practice', { research, ...PROBLEMS })],
      ['test', await call('exam', { research, ...TEST })],
    ];
    for (const [what, { text, data }] of made) {
      const { link, toClaude, research: from, ...shown } = data;
      assert.match(link, /^https:\/\/learn\.example\.com\/l\/[0-9a-f]{32}$/, what);
      assert.deepEqual(text.split('\n').slice(1, 3), [`Link: ${link}`, wordsOf(what, link)]);
      const page = await get(link);
      assert.equal(page.status, 200);
      const html = await page.text();
      assert.deepEqual(bakedIn(html), { ...shown, home: '/lessons' }, `${what}: what the page in the chat gets too`);
      assert.equal(from, research);
      assert.ok(!html.includes(research), 'whoever has the link does not get to the research');
      assert.ok(!html.includes(link.slice(-32)), 'and the page does not say its own address');
    }
    assert.equal(new Set(made.map(([, { data }]) => data.link)).size, 3);
  } finally {
    await close();
  }
});

test('the page behind a link is the file a server on the student’s own computer writes, with the 3D models of its pictures, and a way to My lessons', async () => {
  const models = await readModels();
  const { get, taught, close } = await serve();
  try {
    const { data } = await taught(HEART);
    const { brief, lesson, media } = data;
    const html = await (await get(data.link)).text();
    const same = (page) => page.replace(/ nonce="[0-9a-f]+"/, '').replace(',"home":"/lessons"};</script>', '};</script>').replace(/\n*(<script>)/g, '$1');
    assert.ok(same(html) === same(await buildLesson({ brief, lesson, media }, { heart: await models.heart() })));
    assert.deepEqual(bakedIn(html).models, { heart: JSON.parse(await models.heart()) });
  } finally {
    await close();
  }
});

test('a page whose 3D model does not come has the lesson without it, and the log says so', async () => {
  const { get, taught, logged, close } = await serve({ assets: { fetch: async () => { throw new Error('no such file'); } } });
  try {
    const { data } = await taught(HEART);
    const page = await get(data.link);
    assert.equal(page.status, 200);
    assert.equal('models' in bakedIn(await page.text()), false);
    assert.deepEqual(logged, ["A lesson's 3D models did not come: no such file"]);
  } finally {
    await close();
  }
});

test('the link starts with the address people reach the server at, behind a proxy too, and holds only what an address has', async () => {
  const app = served(settings);
  const post = async (headers, method, params) => {
    const r = await app.fetch(new Request('http://10.0.0.7:3000/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }));
    const text = await r.text();
    return JSON.parse(text.match(/^data: (\{.*\})$/m)?.[1] ?? text).result;
  };
  const { structuredContent: { research } } = await post({}, 'tools/call', { name: 'save_research', arguments: QUICK.research });
  const linkWith = async (headers) => (await post(headers, 'tools/call', { name: 'teach', arguments: { research, lesson: QUICK.lesson } })).structuredContent.link.replace(/[0-9a-f]{32}$/, '');
  assert.equal(await linkWith({}), 'http://10.0.0.7:3000/l/');
  assert.equal(await linkWith({ 'x-forwarded-proto': 'https', 'x-forwarded-host': 'learn.example.com' }), 'https://learn.example.com/l/');
  assert.equal(await linkWith({ 'x-forwarded-host': 'a.example "> <b>say' }), 'http://a.examplebsay/l/');
});

// ---- When there is no lesson ---------------------------------------------------------------------------------------

test('a link of the wrong form is told so without a look into any store, and one that names nothing gets the same page', async () => {
  const { get, taught, kv, logged, close } = await serve();
  try {
    const none = async (address) => {
      const page = await get(address);
      assert.equal(page.status, 404, address);
      const html = await page.text();
      assert.match(html, /<h1>There is no lesson here<\/h1><p>A new lesson waits at its link for one day\. Once you open it, it stays in your lessons until you delete it\.<\/p>/);
      assert.match(html, /wait a minute and try again\. If that doesn’t help, ask Claude to make the lesson again\./);
      assert.doesNotMatch(html, /<script/);
      assert.equal(page.headers.get('x-robots-tag'), 'noindex, nofollow');
      assert.match(page.headers.get('content-security-policy'), /^default-src 'none'; style-src 'nonce-[0-9a-f]{32}'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'$/);
    };
    const { data: { link, research } } = await taught();
    const id = link.slice(-32);
    const looked = [];
    const find = kv.getWithMetadata;
    kv.getWithMetadata = (key, ...more) => (looked.push(key), find(key, ...more));
    neon.asked = [];
    for (const wrong of ['', 'x', id.slice(1), `${id}0`, 'A'.repeat(32), `${id}%00`, '..%2F..%2Fetc%2Fpasswd', research, `l-${id}`]) await none(`/l/${wrong}`);
    assert.deepEqual([looked, neon.asked], [[], []]);
    await none(`/l/${'0'.repeat(32)}`);
    // Only an address that a lesson can have is worth another try.
    const again = `<a class="btn go" href="/l/${'0'.repeat(32)}">Try again</a>`;
    assert.ok((await (await get(`/l/${'0'.repeat(32)}`)).text()).includes(again));
    assert.doesNotMatch(await (await get('/l/x')).text(), /Try again|"\/l\//);
    assert.deepEqual([...new Set(looked)], [`lesson:${'0'.repeat(32)}`]);
    // A program that makes the link out of plain text may take along what stands after it.
    for (const after of ['', '.', ',', ')']) assert.equal((await get(link + after)).status, 200, after);
    assert.deepEqual(logged, []);
  } finally {
    await close();
  }
});

test('HEAD answers as GET does, without the page; no other method opens a lesson', async () => {
  const { get, taught, close } = await serve();
  try {
    const { data: { link } } = await taught();
    await get(link);
    for (const [address, status] of [[link, 200], [`/l/${'0'.repeat(32)}`, 404], ['/l/x', 404]]) {
      const [head, page] = [await get(address, { method: 'HEAD' }), await get(address)];
      assert.deepEqual([head.status, await head.text()], [status, '']);
      const plain = ({ headers }) => Object.fromEntries([...headers].map(([name, value]) => [name, value.replace(/nonce-[0-9a-f]+/, 'nonce')]));
      assert.deepEqual(plain(head), plain(page));
    }
    for (const method of ['POST', 'PUT', 'DELETE', 'OPTIONS']) assert.deepEqual([(await get(link, { method })).status, (await get(link, { method })).headers.get('allow')], [405, 'GET'], method);
  } finally {
    await close();
  }
});

// ---- Safety --------------------------------------------------------------------------------------------------------

test('the page may run its own code and load what a lesson needs, and nothing else; it has no origin, and no other site may hold it, find it or hear of it', async () => {
  const { get, taught, close } = await serve();
  try {
    const { data: { link } } = await taught();
    const [page, again] = [await get(link), await get(link)];
    const html = await page.text();
    const rules = Object.fromEntries(page.headers.get('content-security-policy').split('; ').map((rule) => [rule.split(' ')[0], rule.split(' ').slice(1)]));
    const hash = (code) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`;
    // Its scripts, as a browser tells them apart: the lesson by its nonce, the page's own three by what is in them.
    const scripts = [...html.matchAll(/<script([^>]*)>([^]*?)<\/script>/g)].map(([, marks, code]) => ({ nonce: marks.match(/nonce="([0-9a-f]{32})"/)?.[1], code }));
    assert.deepEqual(scripts.map((s) => Boolean(s.nonce)), [true, false, false, false]);
    assert.match(scripts[0].code, /^window\.__PARAMS__ = /);
    const python = 'https://cdn.jsdelivr.net/npm/pyodide@314.0.8/', tracker = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/', models = 'https://storage.googleapis.com/mediapipe-models/';
    assert.deepEqual(rules['script-src'], [`'nonce-${scripts[0].nonce}'`, ...scripts.slice(1).map((s) => hash(s.code)), "'wasm-unsafe-eval'", python, tracker]);
    assert.deepEqual(rules['style-src'], [hash(html.match(/<style>([^]*?)<\/style>/)[1])]);
    assert.deepEqual(rules['connect-src'].slice(0, 2), [python, tracker]);
    assert.ok(rules['connect-src'].length === 4 && rules['connect-src'].slice(2).every((one) => one.startsWith(models) && one.endsWith('.task')));
    assert.deepEqual(rules['img-src'], ['https://commons.wikimedia.org', 'https://upload.wikimedia.org', 'https://thumb.wikimedia.org']);
    assert.deepEqual([rules['worker-src'], rules['media-src']], [['blob:'], ['blob:']]);
    // Without allow-same-origin its code is a stranger to the pages of the account, also to the cookie and to other lessons.
    assert.deepEqual(rules.sandbox, ['allow-scripts', 'allow-popups', 'allow-popups-to-escape-sandbox']);
    for (const none of ['default-src', 'base-uri', 'form-action', 'frame-ancestors']) assert.deepEqual(rules[none], ["'none'"], none);
    assert.equal(Object.keys(rules).length, 11);
    assert.notEqual(again.headers.get('content-security-policy'), page.headers.get('content-security-policy'), 'a nonce is used once');
    const { headers } = page;
    assert.deepEqual(
      ['content-type', 'x-content-type-options', 'referrer-policy', 'x-robots-tag', 'cache-control', 'access-control-allow-origin', 'set-cookie'].map((name) => headers.get(name)),
      ['text/html; charset=utf-8', 'nosniff', 'no-referrer', 'noindex, nofollow', 'no-store', null, null],
    );
  } finally {
    await close();
  }
});

test('no text of a lesson becomes markup or script on its page', async () => {
  const { get, taught, close } = await serve();
  try {
    const bad = '</script><script>alert(1)</script><!--<script><img src=x onerror=alert(1)>$& $` \u2028';
    const lesson = structuredClone(QUICK.lesson);
    lesson.topic = `Sorting ${bad}`.trim();
    lesson.blocks[0].text = `A page says ${bad} </title>.`;
    const { data } = await taught(lesson);
    assert.match(data.lesson.topic, /<\/script><script>alert\(1\)/, 'the server takes such words: they may be what a lesson is about');
    const html = await (await get(data.link)).text();
    const start = html.indexOf('<script nonce=');
    const end = html.indexOf('</script>', start);
    assert.doesNotMatch(html.slice(start + 1, end), /</, 'the lesson’s script holds no sign that opens or closes a tag');
    assert.ok(html.slice(0, start) + html.slice(end + '</script>'.length) === PAGE, 'and all round it is the page as it always is');
    assert.deepEqual(bakedIn(html).lesson, data.lesson, 'the words come through whole');
  } finally {
    await close();
  }
});

// ---- What is kept --------------------------------------------------------------------------------------------------

test('Workers KV keeps a lesson under its id for one day, and only what the page shows', async () => {
  const { get, taught, kv, close } = await serve();
  try {
    const { data } = await taught();
    const { link, toClaude, research, ...shown } = data;
    assert.deepEqual([...kv.kept.keys()], [`brief:${research}`, `lesson:${link.slice(-32)}`]);
    const { value, metadata, expirationTtl } = kv.kept.get(`lesson:${link.slice(-32)}`);
    assert.deepEqual(JSON.parse(value), shown);
    assert.deepEqual([metadata, expirationTtl], [{ title: shown.lesson.topic, kind: 'lesson' }, 24 * 60 * 60]);
    assert.equal((await get(link)).status, 200);
  } finally {
    await close();
  }
});

test('when a lesson can’t be kept it comes all the same, without a link, after one try, and the log says why', async () => {
  let tries = 0;
  const { call, logged, kv, close } = await serve();
  try {
    const { data: { research } } = await call('save_research', LEAF.research);
    kv.put = async () => { tries += 1; throw new Error('KV PUT failed: 429 Too Many Requests'); };
    const calls = [['lesson', 'teach', { lesson: LEAF.lesson }], ['practice set', 'practice', PROBLEMS], ['test', 'exam', TEST]];
    for (const [i, [what, name, given]] of calls.entries()) {
      const { text, data } = await call(name, { research, ...given });
      const words = `You can't see whether the ${what} opened, so don't say that it did. If they can't see it, go through it with them in the chat, and don't build the ${what} again as a page or an artifact of your own. Don't ask in the chat what the ${what} is about to ask.`;
      assert.equal(text.split('\n')[1], words);
      assert.doesNotMatch(text, /^Link:|\/l\/|this link|429/m);
      assert.ok(data.lesson.blocks.length > 0);
      assert.deepEqual(['link' in data, data.toClaude], [false, words]);
      assert.equal(tries, i + 1);
      assert.match(logged[i], /^The lesson's link could not be made: Error: KV PUT failed: 429 Too Many Requests/);
    }
    assert.equal(logged.length, 3);
  } finally {
    await close();
  }
});

test('a lesson that weighs more than an account takes gets no link', async () => {
  const kv = { put: async () => assert.fail('nothing is written') };
  const { keep } = pendingLessons(kv);
  const shown = (letters) => ({ brief: {}, lesson: { topic: 'Long', blocks: ['é'.repeat(letters)] }, media: {} });
  const rest = JSON.stringify(shown(0)).length;
  await assert.rejects(keep('a'.repeat(32), shown(500_000), 'lesson'), new Error(`it weighs ${1_000_000 + rest} bytes, and an account takes 1000000`));
  const written = [];
  kv.put = async (key, value) => void written.push(Buffer.byteLength(value));
  await keep('a'.repeat(32), shown(Math.floor((1_000_000 - rest) / 2)), 'lesson');
  assert.deepEqual(written, [1_000_000 - (rest % 2)]);
});

// ---- What Claude is told ------------------------------------------------------------------------------------------

test('what Claude is told of the link stands first in the data too, for a chat that gives it nothing else', async () => {
  const { taught, close } = await serve();
  try {
    const { text, data } = await taught();
    assert.deepEqual(Object.keys(data).slice(0, 2), ['link', 'toClaude']);
    assert.equal(data.toClaude, wordsOf('lesson', data.link));
    assert.ok(text.includes(data.toClaude));
  } finally {
    await close();
  }
});

test('on the student’s own computer it is the file that Claude is to hand over', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'learn-link-'));
  const [here, there] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'learn-link-test', version: '0.0.0' });
  try {
    await (await createLearn(localStore({ dir, temps: dir }), { page: () => PAGE, bake: buildLesson })()).connect(there);
    await client.connect(here);
    const { structuredContent: { research } } = await client.callTool({ name: 'save_research', arguments: QUICK.research });
    const { content: [{ text }], structuredContent: data } = await client.callTool({ name: 'teach', arguments: { research, lesson: QUICK.lesson } });
    const words = `Give the student this file in every reply that brings a lesson, with a tool that sends files if you have one, or else by its path, in a plain sentence such as "If you don't see the lesson here, open this file in your browser". You can't see whether the lesson opened, so don't say that it did. Nothing they do in the file comes to you, no question and no answer, so ask them how it went. If they can't see it, give the file again, and don't build the lesson again as a page or an artifact of your own. Don't ask in the chat what the lesson is about to ask.`;
    assert.deepEqual(text.split('\n').slice(1, 3), [`File: ${data.file}`, words]);
    assert.deepEqual(Object.keys(data).slice(0, 2), ['file', 'toClaude']);
    assert.equal(data.toClaude, words);
    assert.deepEqual(bakedIn(await readFile(data.file, 'utf8')).lesson, data.lesson);
  } finally {
    await client.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test('what the replies say of the student’s questions and answers holds for a page in the chat, and not for one at a link', async () => {
  // Without accounts there is no page but the one in the chat, and nothing to tell apart.
  const plain = served({});
  const tutors = [await serve(), { ...(await claude(plain)), kv: plain.kv }];
  try {
    for (const [i, { call }] of tutors.entries()) {
      const { data: { research } } = await call('save_research', LEAF.research);
      const [lesson, set, exam] = [await call('teach', { research, lesson: LEAF.lesson }), await call('practice', { research, ...PROBLEMS }), await call('exam', { research, ...TEST })].map(({ text }) => text);
      const atLink = i === 0;
      for (const [text, what] of [[lesson, 'lesson'], [set, 'practice set']]) {
        assert.equal(text.includes(`From a ${what} in the chat, and only from there, the student's questions come to you as plain sentences`), atLink);
        assert.equal(text.includes("The student's questions come to you in the chat as plain sentences"), !atLink);
      }
      assert.doesNotMatch(exam, /takes it now/);
      assert.equal(exam.includes('Once a test in the chat is handed in, the page keeps how each topic went'), atLink);
      assert.equal(exam.includes('Of a test taken at the link there is no summary, so ask them what its results say.'), atLink);
      for (const text of [lesson, set, exam]) assert.equal(text.includes('Nothing they do at the link comes to you'), atLink);
    }
  } finally {
    for (const { close } of tutors) await close();
  }
});

test('nothing Claude reads says that the lesson is open, or where', async () => {
  const { call, close } = await serve();
  try {
    const { data: { research }, text: saved } = await call('save_research', LEAF.research);
    const plan = await call('research_plan', { topic: 'photosynthesis', kind: 'concept' });
    const replies = [await call('teach', { research, lesson: LEAF.lesson }), await call('practice', { research, ...PROBLEMS }), await call('exam', { research, ...TEST })];
    for (const text of [INSTRUCTIONS, saved, plan.text, ...replies.map((r) => r.text)]) assert.doesNotMatch(text, /beside the chat|next to the chat|in front of them|open beside|is open\b/);
  } finally {
    await close();
  }
});
