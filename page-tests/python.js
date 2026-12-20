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
});
after(async () => {
  await browser?.close();
  server?.close();
});

// The open step, its primary, and moving on to a step by pressing Continue until it opens.
const now = () => page.locator('.step[data-state="now"]');
const primary = () => now().locator('[data-primary]');
const label = async () => (await primary().locator('.go-label').textContent()).trim();
const reach = async (id) => {
  for (let k = 0; k < 20 && (await now().getAttribute('id')) !== `step-${id}`; k++) await primary().click();
  assert.equal(await now().getAttribute('id'), `step-${id}`);
};
const band = () => now().locator('.band');
const out = () => now().locator('.code-out');
// Waits for a run to finish: the primary is no longer busy and the status line is clear.
const settled = (ms = 60000) => page.waitForFunction(() => {
  const step = document.querySelector('.step[data-state="now"]');
  return !step.querySelector('[data-primary]').hasAttribute('aria-busy') && !step.querySelector('.status').textContent;
}, null, { timeout: ms });

test('Python starts loading when the lesson opens, and a guess can be typed meanwhile', { timeout: 120000 }, async () => {
  await reach('predict-list');
  assert.equal(await primary().getAttribute('aria-disabled'), 'true', 'no Run before a guess');
  assert.equal(await now().locator('.why-off').textContent(), 'Type a guess first');
  await page.waitForFunction(() => !document.querySelector('#step-predict-list .status').textContent, null, { timeout: 90000 });
});

test('a line number opens its note (after the guess), and the same program shows in other languages', { timeout: 60000 }, async () => {
  const card = () => now().locator('.line-card');
  const lines = () => now().locator('.lang-panel:not([hidden]) .code-gutter .ln');
  assert.equal(await lines().count(), 3, 'a number for each line');
  await lines().nth(1).click();
  assert.match(await card().textContent(), /Python line 2\s*fruits\.append\('pear'\).*Its note opens after your guess/s);
  await now().getByRole('tab', { name: 'JavaScript' }).click();
  assert.match(await now().locator('.lang-panel:not([hidden]) .code-alt').textContent(), /fruits\.push\('pear'\)/);
  assert.ok(await card().isHidden(), 'a new tab closes the card');
  await lines().nth(2).click();
  assert.match(await card().textContent(), /JavaScript line 3.*Not like Python: There are no negative indexes.*Does the job of Python line 3/s);
  await now().getByRole('tab', { name: 'Python' }).click();
  assert.ok(await now().locator('.code-edit').isVisible(), 'back to the Python');
});

test('a prediction is marked against what the code really prints, then the code opens up to change', { timeout: 120000 }, async () => {
  assert.equal(await now().locator('.code-edit').getAttribute('readonly'), '', 'read before you change');
  await now().locator('.code-guess').fill('4  pear');
  assert.equal(await primary().getAttribute('aria-disabled'), null);
  await page.keyboard.press('Enter'); // Enter in the guess runs it
  await band().waitFor({ timeout: 90000 });
  assert.match(await band().textContent(), /^Correct/);
  assert.match(await band().textContent(), /4 pear/);
  assert.equal(await label(), 'Continue');
  assert.equal(await now().locator('.code-edit').getAttribute('readonly'), null);
  // The notes open once the guess is in.
  await now().locator('.lang-panel:not([hidden]) .code-gutter .ln').nth(1).click();
  assert.match(await now().locator('.line-card').textContent(), /adds one item to the end of the list/);
  await now().locator('.code-edit').fill("print(['fig'] * 2)");
  await now().getByRole('button', { name: 'Edit and run' }).click();
  await settled();
  assert.equal(await out().textContent(), "['fig', 'fig']\n");
});

test('a wrong prediction is "not yet", with your guess and what Python printed side by side', { timeout: 60000 }, async () => {
  await reach('predict-copy');
  await now().locator('.code-guess').fill('[70, 85, 90] [70, 85, 90]');
  await primary().click();
  await band().waitFor();
  const text = await band().textContent();
  assert.match(text, /^Not quite/);
  assert.match(text, /You\s*\[70, 85, 90\] \[70, 85, 90\]\s*Python\s*\[70, 85\] \[70, 85, 90\]/);
  assert.ok((await band().locator('mark').count()) > 0, 'the difference is marked');
  assert.match(await page.locator('#step-predict-copy .trail-line').textContent(), /Python said/);
});

test("a change-it exercise is marked against its solution's output, with a hint, then the solution, as misses add up", { timeout: 60000 }, async () => {
  await reach('squares');
  assert.equal(await label(), 'Check');
  await now().locator('.code-edit').fill('for n in range(1, 5):\n    print(n * n)');
  await primary().click();
  await settled();
  assert.match(await band().textContent(), /Not quite.*It should print:\s*1\s*4\s*9\s*16\s*25/s);
  assert.equal(await out().textContent(), '1\n4\n9\n16\n');
  assert.ok(await now().getByRole('button', { name: 'Need a hint?' }).isVisible(), 'a hint is offered');
  assert.equal(await now().getByRole('button', { name: 'Show solution' }).count(), 0, 'not the solution yet');
  await primary().click();
  await settled();
  assert.ok(await now().getByRole('button', { name: 'Show solution' }).isVisible(), 'the solution after two misses');
  await now().locator('.code-edit').fill('for n in range(1, 6):\n    print(n ** 2)');
  await primary().click();
  await settled();
  assert.match(await band().textContent(), /^Correct/);
  assert.equal(await label(), 'Continue');
});

test('a loop that never ends is stopped after 5 seconds without freezing the page, and Python restarts', { timeout: 90000 }, async () => {
  await now().locator('.code-edit').fill('while True:\n    pass');
  await now().getByRole('button', { name: 'Run', exact: true }).click();
  await page.waitForTimeout(2000);
  const alive = await Promise.race([page.evaluate(() => 'answering'), new Promise((r) => setTimeout(() => r('frozen'), 2000))]);
  assert.equal(alive, 'answering', 'the page answers while the loop runs');
  await settled();
  assert.match(await out().textContent(), /Stopped after 5 seconds/);
  await now().locator('.code-edit').fill('nums = [1, 2]\nprint(nums[5])');
  await now().getByRole('button', { name: 'Run', exact: true }).click();
  await settled();
  assert.equal(await out().textContent(), 'Traceback (most recent call last):\n  File "<exec>", line 2, in <module>\nIndexError: list index out of range');
  assert.doesNotMatch(await out().textContent(), /_pyodide|\/lib\/python/, 'no Pyodide frames in the traceback');
  // The error in plain words, with its line marked.
  assert.match(await now().locator('.err-card').textContent(), /What went wrong on line 2.*past the end of the list/s);
  assert.equal(await now().locator('.code-gutter .ln.err').textContent(), '2');
});

test('a quiz hint rules out one more wrong option, with why, before the answer is shown', { timeout: 60000 }, async () => {
  await reach('check');
  const q = now();
  await q.locator('.opt').nth(0).click(); // 4: not quite
  await q.getByRole('button', { name: 'Think so' }).click();
  assert.match(await band().textContent(), /^Not quite/);
  await q.getByRole('button', { name: 'Need a hint?' }).click();
  assert.equal(await q.locator('.opt.out').count(), 1, 'one more wrong option ruled out');
  assert.match(await band().textContent(), /^Hint\s*It isn't [A-D] either:/);
  assert.equal(await q.locator('.opt.out input').isDisabled(), true);
  assert.deepEqual(await q.locator('.acts .sec button').allTextContents(), ['Show answer']);
});

test('a wrong prediction comes back in the review as "why did it print that?", and a missed change-it exercise as itself', { timeout: 120000 }, async () => {
  // The recap: what was missed goes in before it. The prediction, the change-it exercise and the quiz question.
  await page.locator('#chips .chip').last().click();
  assert.equal(await now().getAttribute('id'), 'step-recap');
  assert.equal(await label(), 'Review the 3 I missed');
  await primary().click();
  assert.equal(await now().getAttribute('id'), 'step-predict-copy-0-review');
  // Python's output was shown, so the same guess again would test memory: the review asks why instead.
  assert.match(await now().locator('.was').textContent(), /You predicted\s*\[70, 85, 90\] \[70, 85, 90\]\. Python printed\s*\[70, 85\] \[70, 85, 90\]\./);
  assert.equal(await now().locator('.q').textContent(), 'Why did it print that?');
  assert.equal(await primary().getAttribute('aria-disabled'), 'true', 'a reason first');
  await now().locator('textarea.reason').fill('backup was copied before the append, so it keeps two items');
  await primary().click();
  // The lesson's note on the line that explains it, under the student's reason; the student says if they had it.
  assert.equal(await now().locator('textarea.reason').getAttribute('readonly'), '', 'the reason stays, to compare');
  assert.match(await band().textContent(), /^Why it printed that\s*Line 2, backup = scores\[:\]: scores\[:\] slices the whole list/);
  assert.equal(await label(), 'I had it');
  await primary().click();

  // The change-it exercise comes back as itself, from its starting code, marked against its solution.
  assert.equal(await now().getAttribute('id'), 'step-squares-0-review');
  assert.equal(await now().locator('.code-edit').inputValue(), 'for n in range(1, 4):\n    print(n)');
  await now().locator('.code-edit').fill('for n in range(1, 6):\n    print(n * n)');
  await primary().click();
  await settled();
  assert.match(await band().textContent(), /^Correct/);
  await primary().click();

  // The quiz question, then the recap: two put right in the review, and the prediction explained ("I had it" is the
  // student's own word, so it is not counted as put right); each step's line says so.
  assert.equal(await now().getAttribute('id'), 'step-check-0-review');
  await now().getByText('5', { exact: true }).click();
  await now().getByRole('button', { name: 'Think so' }).click();
  await primary().click();
  assert.equal(await now().getAttribute('id'), 'step-recap');
  assert.match(await now().locator('.tally').textContent(), /\D2\s*put right in the review\s*1\s*explained in the review/);
  assert.match(await page.locator('#step-predict-copy .trail-line').textContent(), /Python said .* · 1 explained in review/);
  assert.match(await page.locator('#step-squares .trail-line').textContent(), /1 put right in review/);
});

test('nothing went wrong on the page', () => {
  assert.deepEqual(errors, []);
});
