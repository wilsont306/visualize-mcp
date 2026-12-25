// Checks the packed script in Cloudflare's own runtime, which comes with wrangler: node site/tools/packed.mjs      (pack.mjs makes that script)
// Every file has to come out just as it lies here, and nothing else; and the script has to stay under what the free plan allows, in size and in processor time.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { get } from 'node:http';
import { sep } from 'node:path';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { differences, published } from './files.mjs';
import { SCRIPT, serve, SITE } from './serve.mjs';

const SIZE = 3e6, TIME = 5; // the plan takes 3 MB, compressed, and gives a request 10 ms

const site = await serve({ packed: true }), files = await published(), home = files.find(({ path }) => path === '/index.html');
const ask = (path, options) => fetch(new URL(path, site.address), options);

test('every file comes out as it lies here', async () => assert.deepEqual(await differences(site.address, files), []));

test('nothing else does', async () => {
  const here = (await readdir(SITE, { recursive: true })).map((name) => `/${name.split(sep).join('/')}`).filter((path) => !files.some((file) => file.path === path));
  assert.ok(here.includes('/tools/pack.mjs'));
  for (const path of [...here, '/nope', '/__proto__']) assert.equal((await ask(path)).status, 404, path);
});

test('what a browser has already it does not get again', async () => {
  for (const { path, mark } of files) for (const says of [`"${mark}"`, `W/"${mark}"`]) {
    const answer = await ask(path, { headers: { 'if-none-match': says } });
    assert.deepEqual([answer.status, answer.headers.get('etag')], [304, `"${mark}"`], path);
  }
  assert.equal((await ask('/', { headers: { 'if-none-match': '"another"' } })).status, 200);
});

test('one can only read it, and no other site can put it in a frame', async () => {
  assert.deepEqual([(await ask('/', { method: 'HEAD' })).status, (await ask('/', { method: 'POST' })).status], [200, 405]);
  for (const path of ['/', '/lessons/cell.html', '/nope']) assert.equal((await ask(path)).headers.get('content-security-policy'), "frame-ancestors 'self'", path);
});

// From the question to the last byte it takes at least as long as the processor works on it, and that is the time which every system tells. It takes longer while other programs are at work: so a file may try again.
test(`no file takes ${TIME} ms of processor time`, async (t) => {
  const took = [], answered = (url) => new Promise((done, fails) => { get(url, (answer) => answer.resume().on('end', done)).on('error', fails); });
  for (const { path } of files) {
    let least = Infinity;
    for (let tries = 0; tries < 7 || (least >= TIME && tries < 50); tries++) {
      const from = performance.now();
      await answered(new URL(path, site.address));
      least = Math.min(least, performance.now() - from);
    }
    took.push({ path, least });
  }
  const [longest] = took.sort((a, b) => b.least - a.least);
  t.diagnostic(`at most ${longest.least.toFixed(1)} ms, for ${longest.path}`);
  assert.deepEqual(took.filter(({ least }) => least >= TIME), []);
});

test('it is small enough', async (t) => {
  const size = gzipSync(await readFile(SCRIPT), { level: 9 }).length;
  t.diagnostic(`${(size / 1e6).toFixed(2)} MB compressed`);
  assert.ok(size < SIZE, `${size} bytes`);
});
