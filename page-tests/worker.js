// npm run test:worker
//
// Runs the Cloudflare Worker in Cloudflare's own runtime (wrangler dev, with a local KV namespace) and talks to it as
// Claude would: over Streamable HTTP. Photos come from a stand-in for Wikimedia Commons in this file: worker-commons.js
// is the Worker, pointed at it. Slower than npm test, and npx fetches wrangler the first time.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';

const ROOT = new URL('../', import.meta.url);
const PORT = 8700 + Math.floor(Math.random() * 200);
const BASE = `http://127.0.0.1:${PORT}`;
const load = async (name) => JSON.parse(await readFile(new URL(`docs/examples/${name}.json`, ROOT), 'utf8'));
const PY = await load('python-basics');

// The stand-in for Commons. The search "bowline knot" finds three photos: one whose small copy comes, one whose copy has
// moved, and one whose copy is too big for a chat. Any other search is one too many.
const PICTURE = Uint8Array.from({ length: 60_000 }, (_, i) => (i * 31 + (i >> 8)) & 255);
const commons = createServer((req, res) => {
  const { pathname, searchParams } = new URL(req.url, `http://${req.headers.host}`);
  const send = (type, body) => res.writeHead(200, { 'content-type': type }).end(body);
  if (pathname === '/small.jpg') return send('image/jpeg', PICTURE);
  if (pathname === '/big.gif') return send('image/gif', Buffer.alloc(400_000, 1));
  if (pathname === '/moved.jpg') return res.writeHead(302, { location: '/small.jpg' }).end();
  if (searchParams.get('gsrsearch') !== 'bowline knot') return res.writeHead(429).end('Too many requests');
  const photo = (name, copy, index) => ({ title: `File:${name}`, index, imageinfo: [{ mime: 'image/jpeg', width: 1600, height: 1200, thumburl: `http://${req.headers.host}/${copy}`, thumbwidth: 250, thumbheight: 188, extmetadata: { ImageDescription: { value: '<p>A bowline</p>' } } }] });
  return send('application/json', JSON.stringify({ query: { pages: [photo('Moved.jpg', 'moved.jpg', 2), photo('Knot.jpg', 'small.jpg', 1), photo('Big.gif', 'big.gif', 3)] } }));
});

let dev;
let output = '';
before(async () => {
  commons.listen(0, '127.0.0.1');
  await once(commons, 'listening');
  dev = spawn('npx', ['wrangler', 'dev', 'page-tests/worker-commons.js', '--var', `COMMONS:http://127.0.0.1:${commons.address().port}`, '--port', String(PORT), '--ip', '127.0.0.1'], {
    cwd: ROOT,
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
    shell: process.platform === 'win32',
    detached: process.platform !== 'win32', // its own process group, so after() can stop wrangler and workerd too
  });
  dev.stdout.on('data', (d) => (output += d));
  dev.stderr.on('data', (d) => (output += d));
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(`${BASE}/health`)).ok) return;
    } catch {}
    await sleep(1000);
  }
  throw new Error(`wrangler dev did not start:\n${output.slice(-2000)}`);
});
after(() => {
  commons.close();
  if (!dev) return;
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(dev.pid), '/t', '/f']);
  else process.kill(-dev.pid, 'SIGTERM');
});

async function connect() {
  const client = new Client({ name: 'learn-worker-test', version: '0.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${BASE}/mcp`)));
  return client;
}
const call = async (client, name, args) => {
  const r = await client.callTool({ name, arguments: args });
  return { refused: r.isError === true, text: r.content.map((c) => c.text).join('\n'), data: r.structuredContent };
};

test('in the Workers runtime the server offers the six tools and the lesson page built ahead of time', { timeout: 60000 }, async () => {
  const client = await connect();
  try {
    const { tools } = await client.listTools();
    // What Claude sees: the page has one more, for itself.
    assert.deepEqual(tools.filter((t) => t._meta?.ui?.visibility?.join() !== 'app').map((t) => t.name).sort(), ['exam', 'find_photos', 'practice', 'research_plan', 'save_research', 'teach']);
    assert.ok(tools.some((t) => t.name === 'picture_model'));
    // The page's address carries a hash of the page built ahead of time.
    const uri = tools.find((t) => t.name === 'teach')._meta.ui.resourceUri;
    assert.match(uri, /^ui:\/\/learn\/lesson-[0-9a-f]{6,}\.html$/);
    const { LESSON_PAGE } = await import(new URL('worker/lesson-page.js', ROOT));
    assert.ok(createHash('sha256').update(LESSON_PAGE).digest('hex').startsWith(uri.slice('ui://learn/lesson-'.length, -'.html'.length)), 'the start of the SHA-256 of the page the Worker serves');
    const r = await client.readResource({ uri });
    assert.equal(r.contents[0].text, LESSON_PAGE);
    assert.ok(r.contents[0].text.length > 1e6, 'the whole page, three.js and all');
    assert.deepEqual(r.contents[0]._meta.ui.permissions, { camera: {} });
    // The lesson asks to open beside the chat; more practice shows on the same page at its own address, inline only.
    assert.equal(r.contents[0]._meta.ui.preferredDisplayMode, 'fullscreen');
    assert.deepEqual(r.contents[0]._meta.ui.availableDisplayModes, ['inline', 'fullscreen']);
    const practice = tools.find((t) => t.name === 'practice')._meta.ui.resourceUri;
    assert.match(practice, /^ui:\/\/learn\/practice-[0-9a-f]{6,}\.html$/);
    const p = await client.readResource({ uri: practice });
    assert.equal(p.contents[0].text, LESSON_PAGE.replace('data-modes="inline fullscreen"', 'data-modes="inline"'));
    assert.notEqual(p.contents[0].text, LESSON_PAGE);
    assert.deepEqual(p.contents[0]._meta.ui.availableDisplayModes, ['inline']);
    assert.equal('preferredDisplayMode' in p.contents[0]._meta.ui, false);
    // The address from before the hash answers with the same page, for older chats.
    assert.equal((await client.readResource({ uri: 'ui://learn/lesson.html' })).contents[0].text, LESSON_PAGE);
  } finally {
    await client.close();
  }
});

test('research saved to KV in one connection is taught from in another; unknown ids are refused', { timeout: 60000 }, async () => {
  const a = await connect();
  const saved = await call(a, 'save_research', PY.research);
  await a.close();
  assert.equal(saved.refused, false, saved.text);
  const b = await connect();
  try {
    const taught = await call(b, 'teach', { research: saved.data.research, lesson: PY.lesson });
    assert.equal(taught.refused, false, taught.text);
    assert.doesNotMatch(taught.text, /^File:/m);
    const missing = await call(b, 'teach', { research: 'r-0123456789abcdef01234567', lesson: PY.lesson });
    assert.equal(missing.refused, true);
    assert.match(missing.text, /Research comes first/);
  } finally {
    await b.close();
  }
});

test('the next day, in another connection, research_plan gives the research in KV back by its id, and practice is set from it', { timeout: 60000 }, async () => {
  const a = await connect();
  const { research } = (await call(a, 'save_research', PY.research)).data;
  await a.close();
  const b = await connect();
  try {
    const asked = { topic: PY.research.topic, kind: PY.research.kind };
    const back = await call(b, 'research_plan', { ...asked, research });
    assert.match(back.text, /^The research "r-[0-9a-f]{24}" is still here/);
    assert.ok(back.text.includes(`- ${PY.research.facts[0].text} [`));
    const set = await call(b, 'practice', { research, problems: [{ kind: 'number', q: 'How many are 2 loops and 3 more?', answer: 5, solution: ['2 + 3 = 5'] }], sources: [1] });
    assert.equal(set.refused, false, set.text);
    assert.deepEqual([set.data.research, 'local' in set.data], [research, false]);
    const none = await call(b, 'research_plan', { ...asked, research: 'r-0123456789abcdef01234567' });
    assert.match(none.text, /^Nothing is kept under that research id/);
    assert.match(none.text, /^Research plan for /m);
  } finally {
    await b.close();
  }
});

test('a test is set from research in KV, and is kept for its link, as a lesson is', { timeout: 60000 }, async () => {
  const client = await connect();
  try {
    const saved = await call(client, 'save_research', (await load('photosynthesis-notes')).research);
    const set = await call(client, 'exam', { research: saved.data.research, ...(await load('photosynthesis-test')) });
    assert.equal(set.refused, false, set.text);
    assert.equal(set.data.research, saved.data.research);
    assert.equal(set.data.lesson.blocks[0].questions.length, 10);
    assert.doesNotMatch(set.text, /^File:|Left out/m);
    const { toClaude, research, link, ...shown } = set.data;
    assert.deepEqual(bakedIn(await (await fetch(link)).text()), shown);
    assert.deepEqual((await client.listTools()).tools.find((t) => t.name === 'exam').annotations, { destructiveHint: false });
  } finally {
    await client.close();
  }
});

// A lesson's link. The page at it is put together from the page built ahead of time, the lesson in KV and the model in the Worker's
// assets, and what it may run and load is worked out when the Worker is built.
const bakedIn = (html) => JSON.parse(html.match(/window\.__PARAMS__ = (\{.*\});<\/script>/)[1]);

test('in the Workers runtime a lesson opens at its link in any browser, with its 3D model, and no script but its own may run there', { timeout: 60000 }, async () => {
  const client = await connect();
  try {
    const { data: { research } } = await call(client, 'save_research', PY.research);
    const { text, data } = await call(client, 'teach', { research, lesson: { ...PY.lesson, blocks: [PY.lesson.blocks[0], { type: 'scene', id: 'look', title: 'Inside', picture: 'heart' }] } });
    assert.ok(data.link.startsWith(`${BASE}/l/`) && /^[0-9a-f]{32}$/.test(data.link.slice(-32)), data.link);
    assert.ok(text.includes(`Link: ${data.link}\n${data.toClaude}\n`));
    const page = await fetch(data.link);
    const html = await page.text();
    assert.deepEqual([page.status, page.headers.get('content-type')], [200, 'text/html; charset=utf-8']);
    const { models, ...shown } = bakedIn(html);
    assert.deepEqual(shown, { brief: data.brief, lesson: data.lesson, media: data.media });
    assert.deepEqual(models, { heart: JSON.parse(await readFile(new URL('src/pictures/models/heart.json', ROOT), 'utf8')) });
    assert.ok(!html.includes(research));
    const policy = page.headers.get('content-security-policy');
    for (const [, marks, code] of html.matchAll(/<script([^>]*)>([^]*?)<\/script>/g)) {
      const nonce = marks.match(/nonce="([0-9a-f]{32})"/)?.[1];
      assert.ok(policy.includes(nonce ? `'nonce-${nonce}'` : `'sha256-${createHash('sha256').update(code).digest('base64')}'`), code.slice(0, 80));
    }
    assert.doesNotMatch(policy, /unsafe-inline|'unsafe-eval'/);
    assert.match(policy, /frame-ancestors 'none'/);
    const head = await fetch(data.link, { method: 'HEAD' });
    assert.deepEqual([head.status, await head.text()], [200, '']);
    for (const none of [`${BASE}/l/${'0'.repeat(32)}`, `${BASE}/l/x`, data.link.slice(0, -1)]) {
      const gone = await fetch(none);
      assert.equal(gone.status, 404);
      assert.match(await gone.text(), /<h1>There is no lesson here<\/h1>/);
    }
  } finally {
    await client.close();
  }
});

test('in the Workers runtime a lesson gets a ready-made 3D picture by its name', { timeout: 60000 }, async () => {
  const client = await connect();
  try {
    assert.match((await call(client, 'research_plan', { topic: 'How the heart pumps blood', kind: 'concept' })).text, /^- "heart": /m);
    const { data } = await call(client, 'save_research', PY.research);
    const lesson = (picture) => ({ ...PY.lesson, blocks: [PY.lesson.blocks[0], { type: 'scene', id: 'look', title: 'Inside', picture }] });
    const taught = await call(client, 'teach', { research: data.research, lesson: lesson('heart') });
    assert.equal(taught.refused, false, taught.text);
    assert.deepEqual(taught.data.lesson.blocks.at(-1).picture, JSON.parse(await readFile(new URL('src/pictures/heart.json', ROOT), 'utf8')));
    assert.match((await call(client, 'teach', { research: data.research, lesson: lesson('hart') })).text, /no ready-made picture "hart"\. The nearest: "heart"/);
  } finally {
    await client.close();
  }
});

test('in the Workers runtime the page gets the 3D model of a picture, which is a file beside the code', { timeout: 60000 }, async () => {
  const client = await connect();
  try {
    const { contents: [it] } = await client.readResource({ uri: 'ui://learn/model/heart' });
    assert.equal(it.text, (await readFile(new URL('../src/pictures/models/heart.json', import.meta.url), 'utf8')).trim());
    assert.equal((await client.callTool({ name: 'picture_model', arguments: { id: 'heart' } })).structuredContent.model, it.text);
    await assert.rejects(client.readResource({ uri: 'ui://learn/model/nothing' }));
  } finally {
    await client.close();
  }
});

test('in the Workers runtime find_photos gives each photo with its picture, or without one that did not come', { timeout: 60000 }, async () => {
  const client = await connect();
  try {
    const r = await client.callTool({ name: 'find_photos', arguments: { search: ['bowline knot'] } });
    assert.notEqual(r.isError, true, r.content[0].text);
    assert.deepEqual(r.content.map((c) => c.type), ['text', 'image', 'text', 'text', 'text'], JSON.stringify(r.content).slice(0, 2000));
    const [knot, picture, moved, big] = r.content;
    assert.match(knot.text, /^"Knot\.jpg"\nCommons says it shows: “A bowline”/);
    assert.equal(picture.mimeType, 'image/jpeg');
    assert.deepEqual(Buffer.from(picture.data, 'base64'), Buffer.from(PICTURE), 'the picture, byte for byte');
    assert.match(moved.text, /^"Moved\.jpg"[\s\S]*No picture here: Wikimedia did not send it/, 'a redirect is not followed');
    assert.match(big.text, /^"Big\.gif"[\s\S]*No picture here: it is too big/);
    const busy = await call(client, 'find_photos', { search: ['rope'] });
    assert.equal(busy.refused, true);
    assert.match(busy.text, /^Wikimedia Commons was too busy\. Do something else for about half a minute/);
  } finally {
    await client.close();
  }
});

test('the plain routes work in the Worker too', { timeout: 30000 }, async () => {
  assert.equal(await (await fetch(`${BASE}/health`)).text(), 'ok\n');
  assert.match(await (await fetch(`${BASE}/`)).text(), new RegExp(`${BASE.replace(/[.]/g, '\\.')}/mcp`));
  assert.equal((await fetch(`${BASE}/nope`)).status, 404);
  // The files beside the code (worker/assets) take none of these addresses, also when a browser goes there by itself.
  const goes = { headers: { accept: 'text/html', 'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document' } };
  assert.match(await (await fetch(`${BASE}/`, goes)).text(), new RegExp(`${BASE.replace(/[.]/g, '\\.')}/mcp`));
  assert.equal(await (await fetch(`${BASE}/health`, goes)).text(), 'ok\n');
  const [there, plain] = await Promise.all([fetch(`${BASE}/mcp`, goes), fetch(`${BASE}/mcp`)]);
  assert.deepEqual([there.status, await there.text()], [plain.status, await plain.text()]);
  assert.equal((await fetch(`${BASE}/nope`, goes)).status, 404);
});
