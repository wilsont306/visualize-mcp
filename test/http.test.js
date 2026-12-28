import { test, after } from 'node:test';
import { Agent, request } from 'node:http';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { MAX_CALL } from '../src/learn.js';
import { startHttp } from '../src/http.js';
import { createWebApp } from '../src/web.js';
import { hostedStore } from '../src/store.js';
import { kvStore } from '../src/kv-store.js';

const load = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
const QUICK = await load('quicksort');
const PY = await load('python-basics');

// Started before any test is there, so that after() can close it even when no test here has the name asked for.
const tmp = await mkdtemp(join(tmpdir(), 'learn-http-'));
const hosted = await startHttp({ port: 0, store: hostedStore({ dir: join(tmp, 'data') }) });
after(async () => {
  await hosted.close();
  await rm(tmp, { recursive: true, force: true });
});

async function connect(url = hosted.url) {
  const client = new Client({ name: 'learn-http-test', version: '0.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(url)));
  return client;
}
async function call(client, name, args) {
  const r = await client.callTool({ name, arguments: args });
  return { refused: r.isError === true, text: r.content.map((c) => c.text).join('\n'), data: r.structuredContent };
}

test('over HTTP the server offers the same six tools, the learn prompt and the lesson page with its CSP', async () => {
  const client = await connect();
  try {
    const { tools } = await client.listTools();
    // What Claude sees: the page has one more, for itself.
    assert.deepEqual(tools.filter((t) => t._meta?.ui?.visibility?.join() !== 'app').map((t) => t.name).sort(), ['exam', 'find_photos', 'practice', 'research_plan', 'save_research', 'teach']);
    assert.ok(tools.some((t) => t.name === 'picture_model'));
    const uri = tools.find((t) => t.name === 'teach')._meta.ui.resourceUri;
    assert.match(uri, /^ui:\/\/learn\/lesson-[0-9a-f]{6,}\.html$/);
    const { prompts } = await client.listPrompts();
    assert.deepEqual(prompts.map((p) => p.name), ['learn']);
    const r = await client.readResource({ uri });
    assert.match(r.contents[0].text, /<title>Lesson<\/title>/);
    assert.ok(createHash('sha256').update(r.contents[0].text).digest('hex').startsWith(uri.slice('ui://learn/lesson-'.length, -'.html'.length)), 'the hash is of the page it serves');
    assert.deepEqual(r.contents[0]._meta.ui.permissions, { camera: {} });
    // The address from before the hash answers with the same page, for older chats.
    assert.equal((await client.readResource({ uri: 'ui://learn/lesson.html' })).contents[0].text, r.contents[0].text);
  } finally {
    await client.close();
  }
});

test('a request holds five calls at most, and one with lists inside lists without end is refused in words', async () => {
  const post = (body) => fetch(hosted.url, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body });
  const list = (id) => ({ jsonrpc: '2.0', id, method: 'tools/list' });
  assert.equal((await post(JSON.stringify([1, 2, 3, 4, 5].map(list)))).status, 200);
  const many = await post(JSON.stringify([1, 2, 3, 4, 5, 6].map(list)));
  assert.equal(many.status, 400);
  assert.match(await many.text(), /5 calls at most, not 6/);
  assert.equal((await post('{"a":')).status, 400, 'what is no JSON has MCP’s own answer');
  const question = '{"kind":"choice","q":"Q?","options":["a","b"],"answer":0,"why":[null,"No."]';
  const deep = `${question},"again":`.repeat(9000) + `${question}}` + '}'.repeat(9000);
  const lesson = `{"topic":"T","goal":"G","blocks":[{"type":"quiz","id":"q","questions":[${deep}],"sources":[1]}]}`;
  const answer = await (await post(`{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"teach","arguments":{"research":"r-${'a'.repeat(24)}","lesson":${lesson}}}}`)).text();
  assert.match(answer, /more than 40 things one inside the other/);
  assert.doesNotMatch(answer, /call stack/);
});

test('research saved in one connection can be taught from in another, and the result carries no file path', async () => {
  const a = await connect();
  const saved = await call(a, 'save_research', PY.research);
  await a.close();
  assert.equal(saved.refused, false, saved.text);
  assert.match(saved.data.research, /^r-[0-9a-f]{24}$/);

  const b = await connect();
  try {
    const taught = await call(b, 'teach', { research: saved.data.research, lesson: PY.lesson });
    assert.equal(taught.refused, false, taught.text);
    assert.doesNotMatch(taught.text, /^File:/m);
    assert.equal(taught.data.lesson.topic, PY.lesson.topic);
    assert.deepEqual(Object.keys(taught.data.brief).sort(), ['kind', 'references', 'safety', 'sources', 'topic']);
  } finally {
    await b.close();
  }
});

test('teach refuses research it does not have, and a made-up or malformed id finds nothing', async () => {
  const client = await connect();
  try {
    for (const research of ['r-00000000', 'r-0123456789abcdef01234567', '../../etc/passwd', 'r-AAAA']) {
      const r = await call(client, 'teach', { research, lesson: QUICK.lesson });
      assert.equal(r.refused, true);
      assert.match(r.text, /Research comes first/);
    }
  } finally {
    await client.close();
  }
});

test('with a data directory, saved research survives a restart', async () => {
  const dir = join(tmp, 'restart');
  const first = await startHttp({ port: 0, store: hostedStore({ dir }) });
  let id;
  try {
    const c = await connect(first.url);
    id = (await call(c, 'save_research', QUICK.research)).data.research;
    await c.close();
  } finally {
    await first.close();
  }
  assert.deepEqual(await readdir(dir), [`${id}.json`]);
  const second = await startHttp({ port: 0, store: hostedStore({ dir }) });
  try {
    const c = await connect(second.url);
    const r = await call(c, 'teach', { research: id, lesson: QUICK.lesson });
    await c.close();
    assert.equal(r.refused, false, r.text);
  } finally {
    await second.close();
  }
});

test('the hosted store forgets research after the days it keeps it, and the oldest past its cap', async () => {
  let clock = 0;
  const day = 24 * 60 * 60 * 1000;
  const store = hostedStore({ days: 2, max: 2, now: () => clock });
  await store.saveBrief('r-aa', { n: 1 });
  clock = day;
  await store.saveBrief('r-bb', { n: 2 });
  assert.deepEqual(await store.loadBrief('r-aa'), { n: 1 });
  clock = 2 * day + 1;
  assert.equal(await store.loadBrief('r-aa'), null, 'expired');
  assert.deepEqual(await store.loadBrief('r-bb'), { n: 2 });
  await store.saveBrief('r-cc', { n: 3 });
  await store.saveBrief('r-dd', { n: 4 });
  assert.equal(await store.loadBrief('r-bb'), null, 'dropped past the cap');
  assert.deepEqual(await store.loadBrief('r-dd'), { n: 4 });
});

test('the plain routes: a health check, a page that says how to connect, and 404 elsewhere', async () => {
  const base = hosted.url.replace(/\/mcp$/, '');
  const health = await fetch(`${base}/health`);
  assert.equal(health.status, 200);
  assert.equal(await health.text(), 'ok\n');
  const home = await fetch(`${base}/`, { headers: { 'x-forwarded-proto': 'https', 'x-forwarded-host': 'learn.example.com' } });
  assert.match(await home.text(), /https:\/\/learn\.example\.com\/mcp/);
  assert.equal((await fetch(`${base}/nope`)).status, 404);
});

test('a call that is too large hears how large one may be and what to do, before all of it is in', async () => {
  const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
  const app = createWebApp({ store: hostedStore(), page: () => '<!doctype html><title>Lesson</title>', log: () => {} });
  // To the server in Node, and to the app itself, as the Worker hands it a request.
  const ways = { node: (sent) => fetch(hosted.url, sent), app: (sent) => app.fetch(new Request('https://learn.example.com/mcp', sent)) };
  // A whole call with its length, or pieces of one with no length and, where asked, with no end.
  const post = (body) => ({ method: 'POST', headers, body, duplex: 'half', signal: AbortSignal.timeout(20_000) });
  const pieces = (body, { ends = true } = {}) =>
    new ReadableStream({
      start(c) {
        for (let i = 0; i < body.length; i += 65_536) c.enqueue(new TextEncoder().encode(body.slice(i, i + 65_536)));
        if (ends) c.close();
      },
    });
  const call = (length) => JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }).padEnd(length);
  try {
    for (const [what, send] of Object.entries(ways)) {
      for (const body of [call(MAX_CALL), pieces(call(MAX_CALL))]) {
        const taken = await send(post(body));
        assert.equal(taken.status, 200, `${what}: as large as one may be`);
        assert.match(await taken.text(), /"name":"teach"/);
      }
      for (const body of [call(MAX_CALL + 1), pieces(call(MAX_CALL + 1), { ends: false })]) {
        const refused = await send(post(body));
        assert.equal(refused.status, 413, `${what}: one byte more`);
        assert.equal(refused.headers.get('content-type'), 'text/plain; charset=utf-8');
        assert.match(await refused.text(), /too large: at most 2 MB\. .*send a shorter one/, what);
      }
    }
    // The Node server reads such a call no further, and says that the connection ends: the next call goes over a new one.
    const agent = new Agent({ keepAlive: true, maxSockets: 1 });
    const over = (body) => new Promise((done, fail) => {
      const req = request(hosted.url, { method: 'POST', headers: { ...headers, 'content-length': body.length }, agent }, (res) => res.resume().on('end', () => done(res)));
      req.on('error', fail).end(body);
    });
    for (let i = 0; i < 3; i++) {
      const refused = await over(call(MAX_CALL + 500_000));
      assert.deepEqual([refused.statusCode, refused.headers.connection], [413, 'close']);
      assert.equal((await over(call(100))).statusCode, 200, 'the next call is answered');
    }
    agent.destroy();
  } finally {
    await app.close();
  }
});

test('the Workers KV store keeps each brief under its id with an expiry, and returns null for one it lacks', async () => {
  const puts = [];
  const data = new Map();
  const kv = {
    async put(key, value, options) {
      puts.push({ key, options });
      data.set(key, value);
    },
    async get(key, type) {
      assert.equal(type, 'json');
      return data.has(key) ? JSON.parse(data.get(key)) : null;
    },
  };
  const store = kvStore(kv, { days: 2 });
  await store.saveBrief('r-abc', { topic: 'x' });
  assert.deepEqual(puts, [{ key: 'brief:r-abc', options: { expirationTtl: 2 * 24 * 60 * 60 } }]);
  assert.deepEqual(await store.loadBrief('r-abc'), { topic: 'x' });
  assert.equal(await store.loadBrief('r-nope'), null);
});

test('a lesson gets a ready-made picture by its name', async () => {
  const client = await connect();
  try {
    const { data } = await call(client, 'save_research', QUICK.research);
    const { refused, text, data: taught } = await call(client, 'teach', { research: data.research, lesson: { topic: 'The heart', goal: 'Say how blood moves.', blocks: [{ type: 'scene', id: 'heart', title: 'The heart', picture: 'heart' }] } });
    assert.equal(refused, false, text);
    assert.equal(taught.lesson.blocks[0].picture.id, 'heart');
  } finally {
    await client.close();
  }
});
