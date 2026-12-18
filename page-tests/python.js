// npm run test:python
//
// Runs the Python example's code exercises in Chromium with real Python (Pyodide) in a worker: a prediction marked
// against what the code really prints, a change-it exercise marked against what its solution prints, a loop that never
// ends stopped after 5 seconds with the page still answering, and a readable error after that. Pyodide is fetched once
// from npm into node_modules/.cache, and served with the lesson from a local web server (a page opened as a file, or
// a worker's requests answered by Playwright, cannot load it). Needs Playwright with its Chromium.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildLesson } from '../src/page.js';
import { PYTHON } from '../src/page/python.js';

function playwright() {
  const require = createRequire(import.meta.url);
  try {
    return require('playwright');
  } catch {
    const global = execFileSync('npm', ['root', '-g'], { encoding: 'utf8', shell: process.platform === 'win32' }).trim();
    return createRequire(join(global, 'noop.js'))('playwright');
  }
}
const { chromium } = playwright();

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const VERSION = PYTHON.base.match(/pyodide@([^/]+)\//)[1];

// Pyodide's files, from npm the first time.
function pyodide() {
  const dir = join(ROOT, 'node_modules', '.cache', `pyodide-${VERSION}`);
  const pkg = join(dir, 'package');
  if (!existsSync(join(pkg, 'pyodide.mjs'))) {
    mkdirSync(dir, { recursive: true });
    execFileSync('npm', ['pack', `pyodide@${VERSION}`, '--silent'], { cwd: dir, shell: process.platform === 'win32' });
    const tgz = readdirSync(dir).find((f) => f.endsWith('.tgz'));
    execFileSync('tar', ['-xzf', tgz], { cwd: dir });
  }
  return pkg;
}

const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm', json: 'application/json', zip: 'application/zip' };
let server, browser, page, base;
const errors = [];

before(async () => {
  const ex = JSON.parse(readFileSync(join(ROOT, 'docs/examples/python-basics.json'), 'utf8'));
  const b = ex.research;
  const html = await buildLesson({ brief: { topic: b.topic, kind: b.kind, sources: b.sources, references: [], safety: [] }, lesson: ex.lesson });
  const files = pyodide();
  server = http.createServer((req, res) => {
    const name = decodeURIComponent(req.url.split('?')[0].slice(1));
    try {
      if (name.includes('..')) throw new Error('no');
      const body = name === 'lesson.html' ? html : readFileSync(join(files, name));
      res.writeHead(200, { 'content-type': TYPES[name.split('.').pop()] ?? 'application/octet-stream', 'access-control-allow-origin': '*' });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 900, height: 900 }, reducedMotion: 'reduce' });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(`${m.type()}: ${m.text()}`));
  await page.addInitScript(`globalThis.__PYTHON_BASE__ = ${JSON.stringify(base)};`);
  await page.goto(`${base}lesson.html`);
  await page.waitForSelector('html[data-ready]');
  await page.click('#step-mode'); // the whole lesson at once: these tests go straight to the code blocks
});
after(async () => {
  await browser?.close();
  server?.close();
});

const block = (id) => page.locator(`#block-${id}`);
const out = (id) => block(id).locator('.code-out');
const answered = async (id, ms = 60000) => {
  await block(id).locator('.code-out:not([hidden])').waitFor({ timeout: ms });
  await page.waitForFunction((sel) => !document.querySelector(sel).textContent, `#block-${id} .code-status`, { timeout: ms });
};

test('a prediction is marked against what the code really prints, then the code opens up to change', { timeout: 120000 }, async () => {
  const b = block('predict-list');
  assert.equal(await b.locator('.code-edit').getAttribute('readonly'), '', 'read before you change');
  await b.locator('.code-guess').fill('4  pear');
  await b.getByRole('button', { name: 'Run it to check' }).click();
  await answered('predict-list', 90000);
  assert.equal(await out('predict-list').textContent(), '4 pear\n');
  assert.match(await b.locator('.verdict').textContent(), /^Right/);
  assert.equal(await b.locator('.code-edit').getAttribute('readonly'), null);
  await b.locator('.code-edit').fill("print(['fig'] * 2)");
  await b.getByRole('button', { name: 'Run again' }).click();
  await answered('predict-list');
  assert.equal(await out('predict-list').textContent(), "['fig', 'fig']\n");
});

test('a wrong prediction is marked wrong, and the real output is shown', { timeout: 60000 }, async () => {
  const b = block('predict-copy');
  await b.locator('.code-guess').fill('[70, 85, 90] [70, 85, 90]');
  await b.getByRole('button', { name: 'Run it to check' }).click();
  await answered('predict-copy');
  assert.equal(await out('predict-copy').textContent(), '[70, 85] [70, 85, 90]\n');
  assert.match(await b.locator('.verdict').textContent(), /^Not quite/);
});

test("a change-it exercise is marked against its solution's output, with a hint, then the solution, as misses add up", { timeout: 60000 }, async () => {
  const b = block('squares');
  const check = () => b.getByRole('button', { name: 'Check' }).click();
  await b.locator('.code-edit').fill('for n in range(1, 5):\n    print(n * n)');
  await check();
  await b.locator('.verdict p').first().waitFor();
  assert.match(await b.locator('.verdict').textContent(), /Not yet.*It should print:\s*1\s*4\s*9\s*16\s*25/s);
  assert.equal(await out('squares').textContent(), '1\n4\n9\n16\n');
  assert.ok(await b.getByRole('button', { name: 'Show a hint' }).isVisible(), 'a hint after the first miss');
  assert.ok(!(await b.locator('details.solution').isVisible()), 'not the solution yet');
  await check();
  await page.waitForFunction(() => document.querySelector('#block-squares details.solution') && !document.querySelector('#block-squares details.solution').hidden);
  await b.locator('.code-edit').fill('for n in range(1, 6):\n    print(n ** 2)');
  await check();
  await page.waitForFunction(() => /^Right/.test(document.querySelector('#block-squares .verdict').textContent));
});

test('a loop that never ends is stopped after 5 seconds without freezing the page, and Python restarts', { timeout: 90000 }, async () => {
  const b = block('squares');
  await b.locator('.code-edit').fill('while True:\n    pass');
  await b.getByRole('button', { name: 'Run', exact: true }).click();
  await page.waitForTimeout(2000);
  const alive = await Promise.race([page.evaluate(() => 'answering'), new Promise((r) => setTimeout(() => r('frozen'), 2000))]);
  assert.equal(alive, 'answering', 'the page answers while the loop runs');
  await answered('squares');
  assert.match(await out('squares').textContent(), /Stopped after 5 seconds/);
  await b.locator('.code-edit').fill('nums = [1, 2]\nprint(nums[5])');
  await b.getByRole('button', { name: 'Run', exact: true }).click();
  await answered('squares', 60000);
  assert.equal(await out('squares').textContent(), 'Traceback (most recent call last):\n  File "<exec>", line 2, in <module>\nIndexError: list index out of range');
  assert.doesNotMatch(await out('squares').textContent(), /_pyodide|\/lib\/python/, 'no Pyodide frames in the traceback');
});

test('nothing went wrong on the page', () => {
  assert.deepEqual(errors, []);
});
