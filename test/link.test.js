// A lesson's link: what the hosted server keeps of a lesson, the page it gives at /l/<id>, and what Claude is told of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client, InMemoryTransport, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createLearn, INSTRUCTIONS } from '../src/learn.js';
import { kvStore } from '../src/kv-store.js';
import { buildLesson } from '../src/page.js';
import { readModels, readPictures } from '../src/pictures.js';
import { hostedStore, localStore } from '../src/store.js';
import { createWebApp } from '../src/web.js';

const load = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
const [QUICK, TEST, LEAF] = [await load('quicksort'), await load('photosynthesis-test'), await load('photosynthesis-notes')];
const PROBLEMS = { problems: [{ kind: 'number', q: 'How many are 2 loops and 3 more?', answer: 5, solution: ['2 + 3 = 5'] }], sources: [1] };
const PAGE = await buildLesson();
const DAY = 24 * 60 * 60 * 1000;
const SITE = 'https://learn.example.com';

// The hosted server with this store. get asks it for an address, tools gives its tools as Claude calls them.
async function serve(store, { site = SITE, ...more } = {}) {
  const logged = [];
  const app = createWebApp({ store, page: () => PAGE, log: (line) => logged.push(line), ...more });
  const get = (address, init) => app.fetch(new Request(new URL(address, site), init));
  const client = new Client({ name: 'learn-link-test', version: '0.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL('/mcp', site), { fetch: (address, init) => app.fetch(new Request(address, init)) }));
  const call = async (name, args) => {
    const r = await client.callTool({ name, arguments: args });
    assert.notEqual(r.isError, true, r.content[0].text);
    return { text: r.content[0].text, data: r.structuredContent };
  };
  const taught = async (lesson = QUICK.lesson) => {
    const { data } = await call('save_research', QUICK.research);
    return { research: data.research, ...(await call('teach', { research: data.research, lesson })) };
  };
  return { get, call, taught, logged, close: async () => (await client.close(), app.close()) };
}
const wordsOf = (what, link) =>
  `Give the student this link in every reply that brings a ${what}, in a plain sentence such as "If you don't see the ${what} here, open it at ${link}". You can't see whether the ${what} opened, so don't say that it did. If they can't see it, give the link again, and don't build the ${what} again as a page or an artifact of your own. Don't ask in the chat what the ${what} is about to ask.`;
// What a page opens, as its script says it.
const bakedIn = (html) => JSON.parse(html.match(/window\.__PARAMS__ = (\{.*\});<\/script>/)[1]);

// ---- The link and its page ----------------------------------------------------------------------------------------

test('teach, practice and exam each give a link of their own, and its page has that lesson and nothing more of the research', async () => {
  const { get, call, close } = await serve(hostedStore());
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
      assert.deepEqual(bakedIn(html), shown, `${what}: what the page in the chat gets too`);
      assert.equal(from, research);
      assert.ok(!html.includes(research), 'whoever has the link does not get to the research');
      assert.ok(!html.includes(link.slice(-32)), 'and the page does not say its own address');
    }
    assert.equal(new Set(made.map(([, { data }]) => data.link)).size, 3);
  } finally {
    await close();
  }
});

test('the page behind a link is the file a server on the student’s own computer writes, with the 3D models of its pictures', async () => {
  const [pictures, models] = [await readPictures(), await readModels()];
  const { get, taught, close } = await serve(hostedStore(), { pictures, models });
  try {
    const { data } = await taught({ topic: 'The heart', goal: 'Say how blood moves.', blocks: [{ type: 'scene', id: 'heart', title: 'The heart', picture: 'heart' }] });
    const { brief, lesson, media } = data;
    const html = await (await get(data.link)).text();
    const same = (page) => page.replace(/ nonce="[0-9a-f]+"/, '').replace(/\n*(<script>)/g, '$1');
    assert.ok(same(html) === same(await buildLesson({ brief, lesson, media }, { heart: await models.heart() })));
    assert.deepEqual(bakedIn(html).models, { heart: JSON.parse(await models.heart()) });
  } finally {
    await close();
  }
});

test('a page whose 3D model does not come has the lesson without it, and the log says so', async () => {
  const models = { heart: async () => { throw new Error('no such file'); } };
  const { get, taught, logged, close } = await serve(hostedStore(), { pictures: await readPictures(), models });
  try {
    const { data } = await taught({ topic: 'The heart', goal: 'Say how blood moves.', blocks: [{ type: 'scene', id: 'heart', title: 'The heart', picture: 'heart' }] });
    const page = await get(data.link);
    assert.equal(page.status, 200);
    assert.equal('models' in bakedIn(await page.text()), false);
    assert.deepEqual(logged, ["A lesson's 3D models did not come: no such file"]);
  } finally {
    await close();
  }
});

test('the link starts with the address people reach the server at, behind a proxy too, and holds only what an address has', async () => {
  const store = hostedStore();
  const app = createWebApp({ store, page: () => PAGE, log: () => {} });
  const post = async (headers, method, params) => {
    const r = await app.fetch(new Request('http://10.0.0.7:3000/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }));
    const text = await r.text();
    return JSON.parse(text.match(/^data: (\{.*\})$/m)?.[1] ?? text).result;
  };
  try {
    const { structuredContent: { research } } = await post({}, 'tools/call', { name: 'save_research', arguments: QUICK.research });
    const linkWith = async (headers) => (await post(headers, 'tools/call', { name: 'teach', arguments: { research, lesson: QUICK.lesson } })).structuredContent.link.replace(/[0-9a-f]{32}$/, '');
    assert.equal(await linkWith({}), 'http://10.0.0.7:3000/l/');
    assert.equal(await linkWith({ 'x-forwarded-proto': 'https', 'x-forwarded-host': 'learn.example.com' }), 'https://learn.example.com/l/');
    assert.equal(await linkWith({ 'x-forwarded-host': 'a.example "> <b>say' }), 'http://a.examplebsay/l/');
  } finally {
    await app.close();
  }
});

// ---- When there is no lesson ---------------------------------------------------------------------------------------

test('a link of the wrong form is told so without a look into the store, and one that names nothing, or is over, gets the same page', async () => {
  let clock = 0;
  const store = hostedStore({ days: 2, now: () => clock });
  const asked = [];
  const { get, taught, logged, close } = await serve({ ...store, loadLesson: (id) => (asked.push(id), store.loadLesson(id)) });
  try {
    const none = async (address) => {
      const page = await get(address);
      assert.equal(page.status, 404, address);
      const html = await page.text();
      assert.match(html, /<h1>There is no lesson here<\/h1><p>A lesson’s link works for 2 days\. This one is over, or a part of the link is missing\.<\/p>/);
      assert.match(html, /wait a minute and load the page again\. Or ask Claude to make the lesson again\./);
      assert.doesNotMatch(html, /<script/);
      assert.equal(page.headers.get('cache-control'), 'no-store', 'a lesson made a moment ago is there the next time');
      assert.equal(page.headers.get('x-robots-tag'), 'noindex, nofollow');
      assert.match(page.headers.get('content-security-policy'), /^default-src 'none'; style-src 'nonce-[0-9a-f]{32}';/);
    };
    const { data: { link, research } } = await taught();
    const id = link.slice(-32);
    for (const wrong of ['', 'x', id.slice(1), `${id}0`, 'A'.repeat(32), `${id}/`, `${id}%00`, '..%2F..%2Fetc%2Fpasswd', research, `l-${id}`]) await none(`/l/${wrong}`);
    assert.deepEqual(asked, []);
    await none(`/l/${'0'.repeat(32)}`);
    assert.deepEqual(asked, ['0'.repeat(32)]);
    assert.equal((await get(link)).status, 200);
    // A program that makes the link out of plain text may take along what stands after it.
    for (const after of ['.', ',', ')']) assert.equal((await get(link + after)).status, 200, after);
    clock = 2 * DAY + 1;
    await none(link);
    assert.deepEqual(logged, []);
  } finally {
    await close();
  }
});

test('where the store fails, the page says to try again, with 503, and only the log says what went wrong', async () => {
  const { get, logged, close } = await serve({ ...hostedStore(), loadLesson: async () => { throw new Error('KV GET failed: 500'); } });
  try {
    const page = await get(`/l/${'a'.repeat(32)}`);
    assert.equal(page.status, 503);
    const html = await page.text();
    assert.match(html, /<h1>This lesson can’t be opened right now<\/h1><p>Wait a minute, then load the page again\.<\/p>/);
    assert.doesNotMatch(html, /KV/);
    assert.equal(logged.length, 1);
    assert.match(logged[0], /^A lesson could not be read: Error: KV GET failed: 500/);
  } finally {
    await close();
  }
});

test('HEAD answers as GET does, without the page; no other method opens a lesson', async () => {
  const { get, taught, close } = await serve(hostedStore());
  try {
    const { data: { link } } = await taught();
    for (const [address, status] of [[link, 200], [`/l/${'0'.repeat(32)}`, 404], ['/l/x', 404]]) {
      const [head, page] = [await get(address, { method: 'HEAD' }), await get(address)];
      assert.deepEqual([head.status, await head.text()], [status, '']);
      const plain = ({ headers }) => Object.fromEntries([...headers].map(([name, value]) => [name, value.replace(/nonce-[0-9a-f]+/, 'nonce')]));
      assert.deepEqual(plain(head), plain(page));
    }
    for (const method of ['POST', 'PUT', 'DELETE', 'OPTIONS']) assert.equal((await get(link, { method })).status, 404, method);
    assert.equal((await get('/l')).status, 404);
  } finally {
    await close();
  }
});

// ---- Safety --------------------------------------------------------------------------------------------------------

test('the page may run its own code and load what a lesson needs, and nothing else; no other site may hold it, find it or hear of it', async () => {
  const { get, taught, close } = await serve(hostedStore());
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
    for (const none of ['default-src', 'base-uri', 'form-action', 'frame-ancestors']) assert.deepEqual(rules[none], ["'none'"], none);
    assert.equal(Object.keys(rules).length, 10);
    assert.notEqual(again.headers.get('content-security-policy'), page.headers.get('content-security-policy'), 'a nonce is used once');
    const { headers } = page;
    assert.deepEqual(
      ['content-type', 'x-content-type-options', 'referrer-policy', 'x-robots-tag', 'cache-control', 'access-control-allow-origin', 'set-cookie'].map((name) => headers.get(name)),
      ['text/html; charset=utf-8', 'nosniff', 'no-referrer', 'noindex, nofollow', 'private, max-age=3600', null, null],
    );
  } finally {
    await close();
  }
});

test('no text of a lesson becomes markup or script on its page', async () => {
  const { get, taught, close } = await serve(hostedStore());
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

test('Workers KV keeps a lesson under its id, for as long as research, and only what the page shows', async () => {
  const kept = new Map();
  const kv = { put: async (key, value, options) => void kept.set(key, { value, options }), get: async (key, type) => (assert.equal(type, 'json'), kept.has(key) ? JSON.parse(kept.get(key).value) : null) };
  const { get, taught, close } = await serve(kvStore(kv, { days: 2 }));
  try {
    const { data } = await taught();
    const { link, toClaude, research, ...shown } = data;
    assert.deepEqual([...kept.keys()], [`brief:${research}`, `lesson:${link.slice(-32)}`]);
    const { value, options } = kept.get(`lesson:${link.slice(-32)}`);
    assert.deepEqual(JSON.parse(value), shown);
    assert.deepEqual(options, { expirationTtl: 2 * 24 * 60 * 60 });
    assert.equal((await get(link)).status, 200);
  } finally {
    await close();
  }
});

test('with a data directory a link works after a restart, until its days are over; then the file goes', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'learn-link-'));
  try {
    const first = await serve(hostedStore({ dir }));
    const { data: { link, research } } = await first.taught();
    await first.close();
    const file = `l-${link.slice(-32)}.json`;
    assert.deepEqual((await readdir(dir)).sort(), [file, `${research}.json`]);
    const second = await serve(hostedStore({ dir }));
    assert.equal((await second.get(link)).status, 200);
    await second.close();
    const store = hostedStore({ dir, now: () => Date.now() + 31 * DAY });
    const third = await serve(store);
    assert.equal((await third.get(link)).status, 404);
    await third.close();
    for (let i = 0; i < 100 && (await readdir(dir)).length; i++) await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(await readdir(dir), []);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('when a lesson can’t be kept it comes all the same, without a link, after one try, and the log says why', async () => {
  let tries = 0;
  const { call, logged, close } = await serve({ ...hostedStore(), keepLesson: async () => { tries += 1; throw new Error('KV PUT failed: 429 Too Many Requests'); } });
  try {
    const { data: { research } } = await call('save_research', LEAF.research);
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

// ---- What Claude is told ------------------------------------------------------------------------------------------

test('what Claude is told of the link stands first in the data too, for a chat that gives it nothing else', async () => {
  const { taught, close } = await serve(hostedStore());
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
    const words = `Give the student this file in every reply that brings a lesson, with a tool that sends files if you have one, or else by its path, in a plain sentence such as "If you don't see the lesson here, open this file in your browser". You can't see whether the lesson opened, so don't say that it did. If they can't see it, give the file again, and don't build the lesson again as a page or an artifact of your own. Don't ask in the chat what the lesson is about to ask.`;
    assert.deepEqual(text.split('\n').slice(1, 3), [`File: ${data.file}`, words]);
    assert.deepEqual(Object.keys(data).slice(0, 2), ['file', 'toClaude']);
    assert.equal(data.toClaude, words);
    assert.deepEqual(bakedIn(await readFile(data.file, 'utf8')).lesson, data.lesson);
  } finally {
    await client.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test('nothing Claude reads says that the lesson is open, or where', async () => {
  const { call, close } = await serve(hostedStore());
  try {
    const { data: { research }, text: saved } = await call('save_research', LEAF.research);
    const plan = await call('research_plan', { topic: 'photosynthesis', kind: 'concept' });
    const replies = [await call('teach', { research, lesson: LEAF.lesson }), await call('practice', { research, ...PROBLEMS }), await call('exam', { research, ...TEST })];
    for (const text of [INSTRUCTIONS, saved, plan.text, ...replies.map((r) => r.text)]) assert.doesNotMatch(text, /beside the chat|next to the chat|in front of them|open beside|is open\b/);
  } finally {
    await close();
  }
});
