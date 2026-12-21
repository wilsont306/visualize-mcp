// npm run test:worker
//
// Runs the Cloudflare Worker in Cloudflare's own runtime (wrangler dev, with a local KV namespace) and talks to it as
// Claude would: over Streamable HTTP. Slower than npm test, and npx fetches wrangler the first time.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';

const ROOT = new URL('../', import.meta.url);
const PORT = 8700 + Math.floor(Math.random() * 200);
const BASE = `http://127.0.0.1:${PORT}`;
const load = async (name) => JSON.parse(await readFile(new URL(`docs/examples/${name}.json`, ROOT), 'utf8'));
const PY = await load('python-basics');

let dev;
let output = '';
before(async () => {
  dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1'], {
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

test('in the Workers runtime the server offers the four tools and the lesson page built ahead of time', { timeout: 60000 }, async () => {
  const client = await connect();
  try {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((t) => t.name).sort(), ['practice', 'research_plan', 'save_research', 'teach']);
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

test('the plain routes work in the Worker too', { timeout: 30000 }, async () => {
  assert.equal(await (await fetch(`${BASE}/health`)).text(), 'ok\n');
  assert.match(await (await fetch(`${BASE}/`)).text(), new RegExp(`${BASE.replace(/[.]/g, '\\.')}/mcp`));
  assert.equal((await fetch(`${BASE}/nope`)).status, 404);
});
