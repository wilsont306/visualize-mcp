// npm run test:python
//
// Runs the Python example's code exercises in Chromium with real Python (Pyodide) in a worker: a prediction marked
// against what the code really prints, a change-it exercise marked against what its solution prints, a loop that never
// ends stopped after 5 seconds with the page still answering, a readable error after that, and each run showing all it
// printed and nothing from the run before. In a sandbox, where a module worker can't start, a classic one runs it. Where
// no worker can be made, Python runs on the page, and the same 5 seconds stop a loop there, even one that catches the
// stop. Pyodide is fetched once from npm into node_modules/.cache, and served with the lesson from a local web server (a
// page opened as a file cannot load it). Needs Playwright with its Chromium.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { pressApart } from './apart.js';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkLesson } from '../src/lesson/check.js';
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
// Python under flaky/ is out of reach while flaky.down: a network blip, or a CDN a school blocks.
const flaky = { down: false };
// A host that allows no workers: Python runs on the page itself.
const STRICT = "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; img-src 'self' data: blob:; font-src data:; worker-src 'none'";

// A tab whose presses reach a stand-in for Claude, which closes again.
async function newTab(options) {
  const tab = await browser.newPage(options);
  await tab.context().route('https://claude.ai/**', (route) => route.fulfill({ contentType: 'text/html', body: 'Claude' }));
  tab.on('popup', (claude) => claude.close());
  return tab;
}

// What a press sends. The page is one of its own, with no chat: it opens in Claude in a new tab, with what Claude has to
// know of the lesson after it (host-small.js), which is left out here.
async function sentFrom(tab) {
  const [message, known] = (await tab.locator('#copy-text').inputValue()).split('\n\n(You can’t see the lesson. ');
  assert.ok(known, 'and what the lesson is about');
  return message;
}

before(async () => {
  const ex = JSON.parse(readFileSync(join(ROOT, 'docs/examples/python-basics.json'), 'utf8'));
  const b = ex.research;
  const html = await buildLesson({ brief: { topic: b.topic, kind: b.kind, sources: b.sources, references: [], safety: [] }, lesson: ex.lesson });
  const files = pyodide();
  server = http.createServer((req, res) => {
    let name = decodeURIComponent(req.url.split('?')[0].slice(1));
    const headers = {};
    try {
      if (name.includes('..')) throw new Error('no');
      if (name.startsWith('flaky/')) {
        if (flaky.down) throw new Error('down');
        name = name.slice('flaky/'.length);
      }
      if (name === 'strict/lesson.html') headers['content-security-policy'] = STRICT;
      const body = name.endsWith('lesson.html') ? html : name === 'blank.html' ? '<!doctype html><title>blank</title>' : name === 'python.js' ? readFileSync(join(ROOT, 'src/page/python.js')) : readFileSync(join(files, name));
      res.writeHead(200, { 'content-type': TYPES[name.split('.').pop()] ?? 'application/octet-stream', 'access-control-allow-origin': '*', ...headers });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
  await pressApart(browser);
  page = await newTab({ viewport: { width: 900, height: 900 }, reducedMotion: 'reduce' });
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

// The open step, its primary, and moving on to a step by pressing Continue until it opens (p: a tab other than the
// shared one).
const now = (p = page) => p.locator('.step[data-state="now"]');
const primary = (p = page) => now(p).locator('[data-primary]');
const label = async () => (await primary().locator('.go-label').textContent()).trim();
const reach = async (id) => {
  for (let k = 0; k < 20 && (await now().getAttribute('id')) !== `step-${id}`; k++) await primary().click();
  assert.equal(await now().getAttribute('id'), `step-${id}`);
};
// Straight to a step by its number beside the card. The review cards have one row, which opens the first of them.
const jump = async (id, p = page) => {
  await p.locator(`#chips [data-step="${id.endsWith('-review') ? '.review' : id}"]`).click();
  assert.equal(await now(p).getAttribute('id'), `step-${id}`);
};
// How a step went, in full, once another step is open: its row's tooltip in Contents, after the name and what it is for.
const went = (id, p = page) => p.locator(`#map-list [data-step="${id}"]`).evaluate((row) => row.title.split('\n').slice(row.querySelector('.s') ? 2 : 1).join('\n'));
const band = () => now().locator('.band');
const out = (p = page) => now(p).locator('.code-out');
// Waits for a run to finish: the primary is no longer busy and the status line is clear.
const settled = (ms = 60000, p = page) => p.waitForFunction(() => {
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
  // How the line differs from the Python can tell what the Python prints: on a predict step it waits for the guess too.
  assert.match(await card().textContent(), /JavaScript line 3.*Does the job of Python line 3.*Its note opens after your guess/s);
  assert.doesNotMatch(await card().textContent(), /Not like Python/);
  await now().getByRole('tab', { name: 'Python' }).click();
  assert.ok(await now().locator('.code-edit').isVisible(), 'back to the Python');
});

test('a prediction is marked against what the code really prints, then the code opens up to change', { timeout: 120000 }, async () => {
  assert.equal(await now().locator('.code-edit').getAttribute('readonly'), '', 'read before you change');
  const sign = () => primary().locator('.kbd').isVisible();
  await now().locator('.code-guess').fill('4');
  assert.equal(await primary().getAttribute('aria-disabled'), null);
  // The box takes several lines: Enter makes one more, and the button beside it has no sign that Enter presses it.
  await page.keyboard.press('Enter');
  await page.keyboard.type(' pear');
  assert.equal(await now().locator('.code-guess').inputValue(), '4\n pear', 'the guess is still being written');
  assert.ok(await band().isHidden(), 'and nothing has run');
  assert.equal(await sign(), false);
  await now().locator('.code-guess').fill('4  pear');
  await page.keyboard.press('Control+Enter'); // which runs it, as Cmd+Enter does
  await band().waitFor({ timeout: 90000 });
  assert.match(await band().textContent(), /^Correct/);
  assert.match(await band().textContent(), /4 pear/);
  assert.equal(await label(), 'Continue');
  assert.equal(await sign(), true, 'the keyboard is on Continue, which Enter presses');
  // Why it prints this comes first, and what its single lines do is there to open.
  assert.match(await band().textContent(), /Why\? append puts pear on the end, so the list has 4 items\..*What its lines do\s*Line 2\. \.append\(\) puts one item/s);
  assert.equal(await now().locator('.code-edit').getAttribute('readonly'), null);
  // The notes open once the guess is in.
  await now().locator('.lang-panel:not([hidden]) .code-gutter .ln').nth(1).click();
  assert.match(await now().locator('.line-card').textContent(), /puts one item on the end of the list/);
  // Edit and run opens the code to change, with the cursor at its end, and runs nothing: that is for Run, in its place.
  await now().getByRole('button', { name: 'Edit and run' }).click();
  assert.ok(await out().isHidden(), 'nothing has run');
  assert.deepEqual(await page.evaluate(() => [document.activeElement.className, document.activeElement.selectionStart === document.activeElement.value.length]), ['code-edit', true]);
  assert.equal(await sign(), false, 'Enter makes a line in the code, too');
  await page.keyboard.press('Backspace');
  await page.keyboard.type(', fruits[0])');
  await now().getByRole('button', { name: 'Run', exact: true }).click();
  await settled();
  assert.equal(await out().textContent(), '4 pear fig\n');
  // What was said of the guess was about the code as it was: under another output it is a fold that says so.
  const aside = band().locator('details.set-aside');
  assert.equal(await aside.locator('summary').first().textContent(), 'Your guess, for the code as it was');
  assert.ok(await band().getByText('Correct', { exact: true }).isHidden(), 'no verdict stands under it');
  assert.ok(await now().locator('.code-guess').isHidden());
  await aside.locator('summary').first().click();
  assert.ok(await band().getByText('Correct', { exact: true }).isVisible(), 'it is there to read');
  // With the lesson's code back, so is all that was said of it.
  await now().getByRole('button', { name: 'Reset code' }).click();
  assert.equal(await aside.count(), 0);
  assert.ok(await band().getByText('Correct', { exact: true }).isVisible());
  assert.ok(await now().locator('.code-guess').isVisible());
  assert.ok(await out().isHidden(), 'and the output of the code that has gone is not');
  // Run with no change, it prints what stands under the verdict already: that is said, and it is not shown a second time.
  await now().getByRole('button', { name: 'Run', exact: true }).click();
  await now().getByText('It ran again. What it printed is below.').waitFor();
  assert.equal((await now().innerText()).match(/^4 pear$/gm).length, 1, await now().innerText());
  assert.ok(await out().isHidden());
  await now().locator('.code-edit').fill("print(['fig'] * 2)");
  await now().getByRole('button', { name: 'Run', exact: true }).click();
  await settled();
  assert.equal(await out().textContent(), "['fig', 'fig']\n");
});

test('a wrong prediction is "not yet", with your guess and what Python printed side by side', { timeout: 120000 }, async () => {
  await reach('predict-copy');
  await now().locator('.code-guess').fill('[70, 85, 90] [70, 85, 90]');
  await primary().click();
  await band().waitFor();
  const text = await band().textContent();
  assert.match(text, /^Not quite/);
  assert.match(text, /You\s*\[70, 85, 90\] \[70, 85, 90\]\s*Python\s*\[70, 85\] \[70, 85, 90\]/);
  assert.ok((await band().locator('mark').count()) > 0, 'the difference is marked');
  assert.match(text, /This exercise comes back at the end\.$/, 'the last thing it says is that the review asks it again');
  await primary().click(); // Continue
  assert.match(await went('predict-copy'), /Python said/);
  // A comma where print() puts a space is a mistake, and the only one marked. (In a tab of its own: the guess at this one was right above.)
  const tab = await newTab({ viewport: { width: 900, height: 900 }, reducedMotion: 'reduce' });
  await tab.addInitScript(`globalThis.__PYTHON_BASE__ = ${JSON.stringify(base)};`);
  await tab.goto(`${base}lesson.html`);
  await tab.waitForSelector('html[data-ready]');
  await jump('predict-list', tab);
  await now(tab).locator('.code-guess').fill('4, pear');
  await primary(tab).click();
  await now(tab).locator('.band').waitFor({ timeout: 90000 });
  assert.match(await now(tab).locator('.band').textContent(), /^Not quite.*You\s*4, pear\s*Python\s*4 pear/s);
  assert.deepEqual(await now(tab).locator('.band mark').allTextContents(), [',']);
  await tab.close();
});

test("a change-it exercise is marked against its solution's output, with a hint, then the solution, as misses add up", { timeout: 60000 }, async () => {
  await reach('squares');
  assert.equal(await label(), 'Check');
  // As they got it, it is no try yet.
  const given = await now().locator('.code-edit').inputValue();
  await primary().click();
  await settled();
  const note = band().locator('.note');
  await note.waitFor();
  assert.match(await band().textContent(), /^\s*Nothing changed yet\s*It ran as you got it\. Change the code, then check it again\.$/);
  assert.equal(await now().locator('.code-edit').inputValue(), given);
  assert.notEqual(await out().textContent(), '', 'what it printed is there to read');
  assert.equal(await now().getByRole('button', { name: 'Need a hint?' }).count(), 0, 'nothing was missed');
  await now().locator('.code-edit').fill('for n in range(1, 5):\n    print(n * n)');
  await primary().click();
  await settled();
  assert.match(await band().textContent(), /Not quite.*It should print this\.\s*1\s*4\s*9\s*16\s*25\s*Try once more, or take a hint\. This exercise comes back at the end\.$/s);
  assert.equal(await out().textContent(), '1\n4\n9\n16\n');
  assert.ok(await now().getByRole('button', { name: 'Need a hint?' }).isVisible(), 'a hint is offered');
  assert.equal(await now().getByRole('button', { name: 'Show solution' }).count(), 0, 'not the solution yet');
  await primary().click();
  await settled();
  await now().getByRole('button', { name: 'Need a hint?' }).click();
  assert.ok(await now().getByRole('button', { name: 'Show solution' }).isVisible(), 'the solution once the hint was read');
  await now().locator('.code-edit').fill('for n in range(1, 6):\n    print(n ** 2)');
  await primary().click();
  await settled();
  assert.match(await band().textContent(), /^Correct/);
  assert.equal(await label(), 'Continue');
});

// Ask on a code step once its answer is out. This page is open on its own, with no chat to post to, so the question
// picked is shown to copy: the message as the chat would get it.
test('once a code step is answered, Ask is about what happened: why it printed that, with the prediction and the output; why the code works, with the code', { timeout: 60000 }, async () => {
  const lesson = JSON.parse(readFileSync(join(ROOT, 'docs/examples/python-basics.json'), 'utf8')).lesson;
  const block = (id) => lesson.blocks.find((b) => b.id === id);
  const where = (b) => `I’m on step ${lesson.blocks.indexOf(b) + 1} of ${lesson.blocks.length}, “${b.title}”, in the lesson “${lesson.topic}”.`;
  const questions = () => now().locator('.ask-list button > span:first-child').allTextContents();
  const pick = async (words) => {
    await now().locator('.ask-list').getByRole('button', { name: words, exact: true }).click();
    return sentFrom(page);
  };
  const plain = (q) => q.replace(/`/g, '');

  // The prediction that matched: the lesson's own question joins the list now that Python's answer is out. With the
  // code as the lesson wrote it (an earlier test changed it; once changed, Ask is about the code as it is now).
  const predict = block('predict-list');
  await jump(predict.id);
  await now().getByRole('button', { name: 'Reset code' }).click();
  await page.locator('#ask-btn').click();
  assert.deepEqual(await questions(), ['Why does it print that?', ...predict.ask.map(plain), 'Can you explain it line by line?', 'What would change what it prints?']);
  assert.equal(await pick('Why does it print that?'), `${where(predict)} The code exercise is “${predict.prompt}” Here is the code.\n\`\`\`python\n${predict.code}\n\`\`\`\nI predicted what it printed.\n\`\`\`\n4 pear\n\`\`\`\nWhy does it print that?`);
  // The one that did not: the prediction and what Python printed, side by side.
  const copied = block('predict-copy');
  await jump(copied.id);
  await page.locator('#ask-btn').click();
  assert.equal(
    await pick('Why does it print that?'),
    `${where(copied)} The code exercise is “${copied.prompt}” Here is the code.\n\`\`\`python\n${copied.code}\n\`\`\`\nI predicted this.\n\`\`\`\n[70, 85, 90] [70, 85, 90]\n\`\`\`\nIt printed this.\n\`\`\`\n[70, 85] [70, 85, 90]\n\`\`\`\nWhy does it print that?`,
  );

  // The change-it exercise, matched on the third try: the code that worked and what it printed go with the question.
  const modify = block('squares');
  await jump(modify.id);
  await page.locator('#ask-btn').click();
  assert.deepEqual(await questions(), ['Can you explain why this works?', ...modify.ask.map(plain), 'Is there a better way to write it?', 'Can you ask me another one like this?']);
  assert.equal(
    await pick('Can you explain why this works?'),
    `${where(modify)} The code exercise is “${modify.prompt}” Here is my code.\n\`\`\`python\nfor n in range(1, 6):\n    print(n ** 2)\n\`\`\`\nIt printed this.\n\`\`\`\n1\n4\n9\n16\n25\n\`\`\`\nIt was right. Can you explain why this works?`,
  );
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

test('Esc, then Tab or Shift+Tab, leaves the code editor, a note says so while it has focus, and Ctrl+Enter still runs', { timeout: 60000 }, async () => {
  const code = now().locator('.code-edit');
  const keys = now().locator('.code-keys');
  const focused = () => page.evaluate(() => document.activeElement.className);
  assert.ok(await keys.isHidden(), 'no note until the editor has focus');
  await code.fill('total = 0');
  await code.press('End');
  assert.ok(await keys.isVisible());
  assert.equal(await keys.textContent(), 'Esc, then Tab, leaves the code. Ctrl+Enter runs it.');
  assert.equal(await code.getAttribute('aria-describedby'), await keys.getAttribute('id'));
  // Tab indents in the editor; Esc, then Tab, moves on to the next control.
  await page.keyboard.press('Tab');
  assert.equal(await code.inputValue(), 'total = 0    ');
  assert.equal(await focused(), 'code-edit');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  assert.notEqual(await focused(), 'code-edit', 'Tab left the editor');
  assert.ok(await keys.isHidden(), 'the note goes with the focus');
  // Shift+Tab goes back, to the line numbers.
  await code.focus();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Shift+Tab');
  assert.match(await focused(), /\bln\b/);
  // Any other key after Esc keeps Tab for indenting.
  await code.focus();
  await page.keyboard.press('Escape');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Tab');
  assert.equal(await focused(), 'code-edit');
  // Ctrl+Enter, or Cmd+Enter on a Mac, runs the code from the editor.
  await code.fill("print('ran from the keyboard')");
  await page.keyboard.press('Control+Enter');
  await settled();
  assert.equal(await out().textContent(), 'ran from the keyboard\n');
  await code.fill("print('and with Cmd')");
  await page.keyboard.press('Meta+Enter');
  await settled();
  assert.equal(await out().textContent(), 'and with Cmd\n');
});

test('a run shows all it printed, a last line without its newline too, and leaves nothing behind for the next run', { timeout: 60000 }, async () => {
  const runIt = async (src) => {
    await now().locator('.code-edit').fill(src);
    await now().getByRole('button', { name: 'Run', exact: true }).click();
    await settled();
    return out().textContent();
  };
  assert.equal(await runIt("for i in range(3):\n    print(i, end=' ')"), '0 1 2 \n');
  assert.equal(await runIt("print('a', end='')\nprint(x)"), 'a\n\nTraceback (most recent call last):\n  File "<exec>", line 2, in <module>\nNameError: name \'x\' is not defined');
  // Code that sends print somewhere else does so for its own run only.
  assert.equal(await runIt('import sys, io\nsys.stdout = io.StringIO()\nprint(6 * 7)'), '(it printed nothing)');
  assert.equal(await runIt('print(6 * 7)'), '42\n');
});

test('a quiz hint rules out one more wrong option, with why, before the answer is shown', { timeout: 60000 }, async () => {
  await reach('check');
  const q = now();
  await q.locator('.opt').nth(0).click(); // 4: not quite
  await primary().click(); // Check
  assert.match(await band().textContent(), /^Not quite/);
  await q.getByRole('button', { name: 'Need a hint?' }).click();
  assert.equal(await q.locator('.opt.out').count(), 1, 'one more wrong option ruled out');
  assert.match(await band().textContent(), /^Not quite.*Hint\s*It isn't [A-D] either\./s, 'the hint comes under what was said');
  assert.equal(await q.locator('.opt.out input').isDisabled(), true);
  assert.deepEqual(await q.locator('.acts .sec button').allTextContents(), ['Show answer']);
});

test('a wrong prediction comes back in the review as "why did it print that?", and a missed change-it exercise as itself', { timeout: 120000 }, async () => {
  // The recap: what was missed goes in before it. The prediction, the change-it exercise and the quiz question.
  await page.locator('#chips .chip').last().click();
  assert.equal(await now().getAttribute('id'), 'step-recap');
  assert.equal(await label(), 'Review the 3');
  await primary().click();
  assert.equal(await now().getAttribute('id'), 'step-predict-copy-0-review');
  // Python's output was shown, so the same guess again would test memory: the review asks why instead.
  assert.deepEqual(await now().locator('.diff > span').allTextContents(), ['You predicted', '[70, 85, 90] [70, 85, 90]', 'Python printed', '[70, 85] [70, 85, 90]']);
  assert.equal(await now().locator('.q').textContent(), 'Why did it print that?');
  assert.equal(await primary().getAttribute('aria-disabled'), 'true', 'a reason first');
  await now().locator('textarea.reason').fill('backup was copied before the append, so it keeps two items');
  await primary().click();
  // The lesson's own reason, then its note on the line, under the student's reason; the student says if they had it.
  assert.equal(await now().locator('textarea.reason').getAttribute('readonly'), '', 'the reason stays, to compare');
  assert.match(await band().textContent(), /^Why it printed that\s*The slice makes a second list, with 70 and 85 in it\..*Line 2 backup = scores\[:\]\s*scores\[:\] is a slice of the whole list\. Like a photocopy/s);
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

  // The quiz question, then the recap: two answered right in the review, and the prediction explained ("I had it" is the
  // student's own word, so it is not counted as right); each step's row in the outline says so.
  assert.equal(await now().getAttribute('id'), 'step-check-0-review');
  await now().getByText('5', { exact: true }).click();
  await primary().click(); // Check
  await primary().click();
  assert.equal(await now().getAttribute('id'), 'step-recap');
  assert.match(await now().locator('.tally').textContent(), /^1 correct 2 answered right in the review 1 explained in the review 8 not tried $/);
  assert.match(await went('predict-copy'), /Python said .* · 1 explained in review/);
  assert.match(await went('squares'), /1 right in review/);
});

test('in the review and at the recap, Ask says which step a card came from, what was predicted and printed, and how the lesson went', { timeout: 60000 }, async () => {
  const lesson = JSON.parse(readFileSync(join(ROOT, 'docs/examples/python-basics.json'), 'utf8')).lesson;
  const copied = lesson.blocks.find((b) => b.id === 'predict-copy');
  const pick = async (words) => {
    await page.locator('#ask-btn').click();
    await now().locator('.ask-list').getByRole('button', { name: words, exact: true }).click();
    return sentFrom(page);
  };
  // The wrong prediction's review card, once the student has written why: the lesson's notes are out, so why in full.
  await jump(`${copied.id}-0-review`);
  assert.equal(
    await pick('Why did it print that?'),
    `I’m reviewing step ${lesson.blocks.indexOf(copied) + 1} of ${lesson.blocks.length}, “${copied.title}”, in the lesson “${lesson.topic}”. The code exercise is “${copied.prompt}” Here is the code.\n\`\`\`python\n${copied.code}\n\`\`\`\nI predicted this.\n\`\`\`\n[70, 85, 90] [70, 85, 90]\n\`\`\`\nIt printed this.\n\`\`\`\n[70, 85] [70, 85, 90]\n\`\`\`\nWhy did it print that?`,
  );
  // The recap: how it went, for a test that fits. Some steps were never opened: the student is at the recap, not done.
  await jump('recap');
  assert.match(await pick('Can you test me on this?'), new RegExp(`^I’m at the recap of the lesson “${lesson.topic}”\\. Can you test me on this\\? Please make it a mock exam of 10 new questions at my level, one at a time, and mark them all at the end\\. Here are my results so far\\. 0 of 1 question right first time\\. 1 of 3 code exercises right first time\\. 2 of 3 right in the review\\. Ask again, on new cases, what I missed the first time\\. That was `));
});

// content-2, content-3 (fix-ask): what shows and what Ask says once the guess is in and the code has been changed.
test('after the guess, another language’s note on a line opens; once the code is changed and run, Ask is about the code as it is now and what it printed', { timeout: 120000 }, async () => {
  const lesson = JSON.parse(readFileSync(join(ROOT, 'docs/examples/python-basics.json'), 'utf8')).lesson;
  const predict = lesson.blocks.find((b) => b.id === 'predict-list');
  const differs = predict.also.find((a) => a.language === 'JavaScript').differs.find((d) => d.line === 3).text.replace(/`/g, '');
  const where = `I’m on step ${lesson.blocks.indexOf(predict) + 1} of ${lesson.blocks.length}, “${predict.title}”, in the lesson “${lesson.topic}”.`;
  const tab = await newTab({ viewport: { width: 900, height: 900 }, reducedMotion: 'reduce' });
  try {
    await tab.addInitScript(`globalThis.__PYTHON_BASE__ = ${JSON.stringify(base)};`);
    await tab.goto(`${base}lesson.html`);
    await tab.waitForSelector('html[data-ready]');
    await jump(predict.id, tab);
    const card = now(tab).locator('.line-card');
    // The JavaScript's line 3, open from before the guess: its note on how it differs waits, then opens.
    await now(tab).getByRole('tab', { name: 'JavaScript' }).click();
    await now(tab).locator('.lang-panel:not([hidden]) .code-gutter .ln').nth(2).click();
    assert.match(await card.textContent(), /Its note opens after your guess\./);
    assert.ok(!(await card.textContent()).includes(differs));
    await now(tab).locator('.code-guess').fill('4 pear');
    await primary(tab).click();
    await now(tab).locator('.band').waitFor({ timeout: 90000 });
    assert.match(await now(tab).locator('.band').textContent(), /^Correct/);
    assert.ok((await card.textContent()).includes(`Not like Python. ${differs}`), await card.textContent());
    assert.doesNotMatch(await card.textContent(), /Its note opens/);

    // The Python changed and run again: Ask sends the code as it is now and what it printed.
    await now(tab).getByRole('tab', { name: 'Python' }).click();
    const mine = "fruits = ['fig', 'kiwi', 'lime']\nfruits.append('pear')\nfruits.append('plum')\nprint(len(fruits), fruits[0])";
    await now(tab).locator('.code-edit').fill(mine);
    await now(tab).getByRole('button', { name: 'Run', exact: true }).click();
    await settled(60000, tab);
    assert.equal(await out(tab).textContent(), '5 fig\n');
    const list = now(tab).locator('.ask-list');
    const asked = async (words) => {
      await list.getByRole('button', { name: words, exact: true }).click();
      return sentFrom(tab);
    };
    const changed = `${where} The code exercise is “${predict.prompt}” My prediction for the lesson’s code was right. Then I changed the code. Here is my code now.\n\`\`\`python\n`;
    await tab.locator('#ask-btn').click();
    assert.equal(await asked('Why does it print that?'), `${changed}${mine}\n\`\`\`\nIt printed this.\n\`\`\`\n5 fig\n\`\`\`\nWhy does it print that?`);
    // Changed again and not run: it says so, and asks about the code, not about an output it has not printed.
    await now(tab).locator('.code-edit').fill(`${mine}\nprint(fruits)`);
    await tab.locator('#ask-btn').click();
    assert.deepEqual(await list.locator('button > span:first-child').allTextContents(), ['What does this code do?', predict.ask[0].replace(/`/g, ''), 'Can you explain it line by line?', 'What should I try changing?']);
    assert.equal(await asked('What does this code do?'), `${changed}${mine}\nprint(fruits)\n\`\`\`\nI haven’t run it since I changed it. What does this code do?`);
    // Back to the lesson's code: the prediction and what it printed, as before any change.
    await now(tab).getByRole('button', { name: 'Reset code' }).click();
    await tab.locator('#ask-btn').click();
    assert.equal(await asked('Why does it print that?'), `${where} The code exercise is “${predict.prompt}” Here is the code.\n\`\`\`python\n${predict.code}\n\`\`\`\nI predicted what it printed.\n\`\`\`\n4 pear\n\`\`\`\nWhy does it print that?`);
  } finally {
    await tab.close();
  }
});

// Ask once an exercise is over, on a tab of its own (html: another lesson's page): the questions it shows on the open
// step, and the message one sends, shown to copy.
async function alone(html = null) {
  const tab = await newTab({ viewport: { width: 900, height: 900 }, reducedMotion: 'reduce' });
  await tab.addInitScript(`globalThis.__PYTHON_BASE__ = ${JSON.stringify(base)};`);
  if (html) await tab.route('**/lesson.html', (route) => route.fulfill({ contentType: 'text/html', body: html }));
  await tab.goto(`${base}lesson.html`);
  await tab.waitForSelector('html[data-ready]');
  return tab;
}
async function asked(tab) {
  await tab.locator('#ask-btn').click();
  const questions = await now(tab).locator('.ask-list button > span:first-child').allTextContents();
  await now(tab).locator('.ask-list button').first().click();
  return { questions, message: await sentFrom(tab) };
}
const example = () => JSON.parse(readFileSync(join(ROOT, 'docs/examples/python-basics.json'), 'utf8')).lesson;
const research = () => JSON.parse(readFileSync(join(ROOT, 'docs/examples/python-basics.json'), 'utf8')).research;
// The parts of a message from a code step: how it starts, a piece of code, and what it printed.
const exercise = (lesson, b) => `I’m on step ${lesson.blocks.indexOf(b) + 1} of ${lesson.blocks.length}, “${b.title}”, in the lesson “${lesson.topic}”. The code exercise is “${b.prompt}”`;
const source = (whose, code) => `Here is ${whose}.\n\`\`\`python\n${code.trim()}\n\`\`\`\n`;
const printed = (text) => `It printed this.\n\`\`\`\n${text}\n\`\`\`\n`;

test('a change-it exercise solved, then its code changed: Ask says it was right and changed since, with the code as it is now and what that printed; the right code put back is right again', { timeout: 120000 }, async () => {
  const lesson = example();
  const b = lesson.blocks.find((x) => x.id === 'squares');
  const what = exercise(lesson, b);
  const own = b.ask[0].replace(/`/g, '');
  const tab = await alone();
  try {
    await jump(b.id, tab);
    const code = now(tab).locator('.code-edit');
    const right = 'for n in range(1, 6):\n    print(n * n)';
    const other = 'for n in range(3):\n    print(n)';
    // Checked, and changed while the check still runs (in the same moment as the press, so no clock decides it): the
    // code marked right is the one that was checked, not the one in the box by then.
    await code.fill(right);
    await now(tab).evaluate((step, text) => {
      step.querySelector('[data-primary]').click();
      const box = step.querySelector('.code-edit');
      box.value = text;
      box.dispatchEvent(new Event('input', { bubbles: true }));
    }, other);
    await now(tab).locator('.band').waitFor({ timeout: 90000 });
    assert.match(await now(tab).locator('.band').textContent(), /^Correct/);
    // Changed and not run since: nothing is said to be right but the code that was.
    let got = await asked(tab);
    assert.equal(got.message, `${what} My code was right. Then I changed it. ${source('my code now', other)}I haven’t run it since I changed it. What does this code do?`);
    assert.deepEqual(got.questions, ['What does this code do?', own, 'Can you explain it line by line?', 'What should I try changing?']);
    // Run: what it printed, and a question about that.
    await now(tab).getByRole('button', { name: 'Run', exact: true }).click();
    await settled(60000, tab);
    assert.equal(await out(tab).textContent(), '0\n1\n2\n');
    got = await asked(tab);
    assert.equal(got.message, `${what} My code was right. Then I changed it. ${source('my code now', other)}${printed('0\n1\n2')}Why does it print that?`);
    assert.deepEqual(got.questions, ['Why does it print that?', own, 'Can you explain it line by line?', 'What would change what it prints?']);
    // The code that was marked, typed again: it was right, and it printed what it did when it was checked.
    await code.fill(right);
    got = await asked(tab);
    const marked = `${what} ${source('my code', right)}${printed('1\n4\n9\n16\n25')}It was right. Can you explain why this works?`;
    assert.equal(got.message, marked);
    assert.deepEqual(got.questions, ['Can you explain why this works?', own, 'Is there a better way to write it?', 'Can you ask me another one like this?']);
    // An emptied box: the code that was right is still what there is to ask about.
    await code.fill('\n');
    assert.equal((await asked(tab)).message, marked);
    // Reset: the lesson's starting code is back, and the message says how it came there.
    await now(tab).getByRole('button', { name: 'Reset code' }).click();
    got = await asked(tab);
    assert.equal(got.message, `${what} My code was right. Then I reset it. ${source('my code now', b.code)}I haven’t run it since I reset it. What does this code do?`);
  } finally {
    await tab.close();
  }
});

test('the worked solution seen, then the code written again as the card says to: Ask says so, with the code as it is now and what it printed, and offers to have it checked', { timeout: 120000 }, async () => {
  const lesson = example();
  const [total, squares] = ['total', 'squares'].map((id) => lesson.blocks.find((b) => b.id === id));
  const tab = await alone();
  try {
    const miss = async (code) => {
      await now(tab).locator('.code-edit').fill(code);
      await primary(tab).click();
      await settled(90000, tab);
      assert.match(await now(tab).locator('.band').textContent(), /^Not quite/);
    };
    // The solution, once the hint was read, where there is one.
    const showSolution = async () => {
      const hint = now(tab).getByRole('button', { name: 'Need a hint?' });
      if (await hint.count()) await hint.click();
      await now(tab).getByRole('button', { name: 'Show solution' }).click();
    };
    await jump(total.id, tab);
    await miss('print(1)');
    await miss('print(2)');
    await showSolution();
    assert.match(await now(tab).locator('.band').textContent(), /^Not quite.*Worked solution.*Read it, then write it yourself without looking\.$/s, 'the solution comes under what was said');
    const what = exercise(lesson, total);
    const own = total.ask[0];
    // As it was when the solution was shown.
    let got = await asked(tab);
    const seen = `${what} ${source('my code', 'print(2)')}${printed('2')}I’ve seen the worked solution. Can you walk me through it?`;
    const explained = ['Can you walk me through it?', own, 'Can you explain the idea behind this?', 'Can you ask me another one like this?'];
    assert.equal(got.message, seen);
    assert.deepEqual(got.questions, explained);
    // The box cleared, to write it without looking: there is nothing of theirs to check yet, so Ask is still about the
    // solution. Emptied, and with the lesson's code put back.
    await now(tab).locator('.code-edit').fill('');
    got = await asked(tab);
    assert.equal(got.message, seen);
    assert.deepEqual(got.questions, explained);
    await now(tab).getByRole('button', { name: 'Reset code' }).click();
    got = await asked(tab);
    assert.equal(got.message, `${what} ${source('my code', total.code)}I haven’t run it since I reset it. I’ve seen the worked solution. Can you walk me through it?`);
    assert.deepEqual(got.questions, explained);
    // Written again, with a slip in it, and not run yet.
    const mine = 'prices = [3, 8, 5]\ntotal = 0\nfor p in prices:\n    total = p\nprint(total)';
    await now(tab).locator('.code-edit').fill(mine);
    got = await asked(tab);
    assert.equal(got.message, `${what} I’ve seen the worked solution. Then I changed my code. ${source('my code now', mine)}I haven’t run it since I changed it. Is my code right?`);
    assert.deepEqual(got.questions, ['Is my code right?', own, 'What does this code do?', 'Can you explain it line by line?']);
    await now(tab).getByRole('button', { name: 'Run', exact: true }).click();
    await settled(60000, tab);
    got = await asked(tab);
    assert.equal(got.message, `${what} I’ve seen the worked solution. Then I changed my code. ${source('my code now', mine)}${printed('5')}Is my code right?`);
    assert.deepEqual(got.questions, ['Is my code right?', own, 'Why does it print that?', 'Can you explain it line by line?']);
    // Emptied again, after a run of its own: what is said is still true of the code there when the solution was shown.
    await now(tab).locator('.code-edit').fill('');
    assert.equal((await asked(tab)).message, seen);

    // Changed before the solution was shown, and not since: two sentences, with a space between them.
    await jump(squares.id, tab);
    await miss('print(1)');
    await miss('print(2)');
    await now(tab).locator('.code-edit').fill('print(3)');
    await showSolution();
    got = await asked(tab);
    assert.equal(got.message, `${exercise(lesson, squares)} ${source('my code', 'print(3)')}I haven’t run it since I changed it. I’ve seen the worked solution. Can you walk me through it?`);
  } finally {
    await tab.close();
  }
});

// The page of the example lesson as a test changed it.
function pageOf(lesson) {
  const { topic, kind, sources } = research();
  return buildLesson({ brief: { topic, kind, sources, references: [], safety: [] }, lesson });
}

test('an exercise whose own solution does not run: Ask says so in a sentence of its own, with the code as it is now', { timeout: 120000 }, async () => {
  const lesson = example();
  const b = lesson.blocks.find((x) => x.id === 'squares');
  b.solution = 'print(squares)';
  const tab = await alone(await pageOf(lesson));
  try {
    await jump(b.id, tab);
    const what = exercise(lesson, b);
    await now(tab).locator('.code-edit').fill('print(1)');
    await primary(tab).click();
    await now(tab).locator('.band').waitFor({ timeout: 90000 });
    assert.match(await now(tab).locator('.band').textContent(), /^This exercise has a mistake/);
    let got = await asked(tab);
    assert.equal(got.message, `${what} ${source('my code', 'print(1)')}${printed('1')}The lesson’s own solution does not run. Can you fix this exercise?`);
    await now(tab).locator('.code-edit').fill('print(2)');
    got = await asked(tab);
    assert.equal(got.message, `${what} ${source('my code', 'print(2)')}I haven’t run it since I changed it. The lesson’s own solution does not run. Can you fix this exercise?`);
  } finally {
    await tab.close();
  }
});

test('code the lesson wrote with Windows line ends, not touched by the student: Ask does not say they changed it', { timeout: 120000 }, async () => {
  const lesson = example();
  const b = lesson.blocks.find((x) => x.id === 'predict-list');
  const code = b.code;
  b.code = code.replace(/\n/g, '\r\n');
  const tab = await alone(await pageOf(lesson));
  try {
    await jump(b.id, tab);
    await now(tab).locator('.code-guess').fill('4 pear');
    await primary(tab).click();
    await now(tab).locator('.band').waitFor({ timeout: 90000 });
    assert.match(await now(tab).locator('.band').textContent(), /^Correct/);
    const got = await asked(tab);
    assert.equal(got.message, `${exercise(lesson, b)} ${source('the code', code)}I predicted what it printed.\n\`\`\`\n4 pear\n\`\`\`\nWhy does it print that?`);
  } finally {
    await tab.close();
  }
});

// teach's description says what the page's Python has (its standard library, with sqlite3) and what it doesn't.
test('a run block can teach SQL: tables made with sqlite3, and the rows a LEFT JOIN gives; numpy, pandas, turtle, threads and the network are not there', { timeout: 120000 }, async () => {
  const code = `import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE owners (id, name);
INSERT INTO owners VALUES (1, 'Ana'), (2, 'Ben'), (3, 'Cho');
CREATE TABLE dogs (name, owner_id);
INSERT INTO dogs VALUES ('Rex', 1), ('Milo', 1), ('Luna', 1), ('Kiki', 2);
""")

query = """
SELECT owners.name, dogs.name
FROM owners
LEFT JOIN dogs ON dogs.owner_id = owners.id
ORDER BY owners.id, dogs.name
"""
for row in db.execute(query):
    print(row)`;
  const b = { type: 'code', id: 'joins', title: 'LEFT JOIN keeps every owner', summary: 'See who is left with no dog', language: 'python', task: 'run', prompt: 'Run it. Which owner has no dog?', code, sources: [1] };
  const lesson = { ...example(), blocks: [b] };
  assert.deepEqual(checkLesson(lesson, { brief: research() }), [], 'the server takes it');
  const tab = await alone(await pageOf(lesson));
  try {
    await jump(b.id, tab);
    await primary(tab).click();
    await settled(90000, tab);
    assert.equal(await out(tab).textContent(), "('Ana', 'Luna')\n('Ana', 'Milo')\n('Ana', 'Rex')\n('Ben', 'Kiki')\n('Cho', None)\n");
    for (const [missing, stops] of [
      ['import numpy', /ModuleNotFoundError: .*'numpy'/],
      ['import pandas', /ModuleNotFoundError: .*'pandas'/],
      ['import turtle', /ModuleNotFoundError: .*'turtle'/],
      ['import threading\nthreading.Thread(target=print).start()', /RuntimeError: can't start new thread/],
      ['from urllib.request import urlopen\nurlopen("http://example.com")', /RemoteDisconnected|URLError/],
    ]) {
      await now(tab).locator('.code-edit').fill(missing);
      await now(tab).getByRole('button', { name: 'Run again' }).click();
      await settled(60000, tab);
      assert.match(await out(tab).textContent(), stops);
    }
  } finally {
    await tab.close();
  }
});

test('the card about an error asks about the line that stopped, also once the student has changed it', { timeout: 120000 }, async () => {
  const lesson = example();
  const b = lesson.blocks.find((x) => x.id === 'squares');
  const tab = await alone();
  try {
    await jump(b.id, tab);
    const code = now(tab).locator('.code-edit');
    await code.fill('nums = [1, 2]\nprint(nums[5])');
    await now(tab).getByRole('button', { name: 'Run', exact: true }).click();
    await settled(90000, tab);
    const card = now(tab).locator('.err-card');
    assert.match(await card.textContent(), /^What went wrong on line 2/);
    const about = async () => {
      await card.getByRole('button', { name: 'Ask about this line' }).click();
      return (await sentFrom(tab)).slice(exercise(lesson, b).indexOf(' The code exercise'));
    };
    const stopped = ' My code stopped with an error on line 2, `print(nums[5])`. Python says `IndexError: list index out of range`. Can you help me see why? A hint first, please.';
    assert.equal(await about(), stopped);
    await code.fill('nums = [1, 2]\nprint(nums[1])');
    assert.equal(await about(), stopped, 'the line as it was when it stopped');
  } finally {
    await tab.close();
  }
});

test('when Python fails to load in the worker, the next run tries the worker again, not the page', { timeout: 120000 }, async () => {
  const tab = await newTab();
  try {
    await tab.goto(`${base}blank.html`);
    flaky.down = true;
    const first = await tab.evaluate(async (from) => {
      const { createRunner } = await import('/python.js');
      window.run = createRunner({ base: from });
      return window.run('').then(() => 'loaded', (err) => `failed: ${err.message}`);
    }, `${base}flaky/`);
    assert.match(first, /^failed: /);
    flaky.down = false;
    const res = await tab.evaluate(() => window.run('import js\nprint(js.globalThis.constructor.name)'));
    assert.equal(res.out, 'DedicatedWorkerGlobalScope\n', 'back in the worker, where a loop can be stopped');
  } finally {
    flaky.down = false;
    await tab.close();
  }
});

test('in a frame with an origin of its own, as in a sandbox, no module worker starts, and Python runs in a classic one: two cards wait for the same Python, and a loop is stopped that the page could not stop itself', { timeout: 120000 }, async () => {
  const tab = await browser.newPage();
  try {
    await tab.goto(`${base}blank.html`);
    const box = await tab.evaluateHandle((src) => document.body.appendChild(Object.assign(document.createElement('iframe'), { sandbox: 'allow-scripts', src })), `${base}blank.html`);
    const frame = await box.asElement().contentFrame();
    await frame.waitForLoadState();
    const did = await frame.evaluate(async (from) => {
      const kinds = [];
      const Real = window.Worker;
      window.Worker = class extends Real {
        constructor(url, options) {
          kinds.push(options.type);
          super(url, options);
        }
      };
      const { createRunner } = await import(`${from}python.js`);
      const run = createRunner({ base: from });
      const first = await Promise.all([run('import js\nprint(js.globalThis.constructor.name)'), run('print(6 * 7)')]);
      const loop = await run('import itertools\nsum(itertools.count())');
      const after = await run('print(1)');
      return { origin: String(self.origin), kinds, first: first.map((r) => r.out), stopped: loop.timedOut, after: after.out };
    }, base);
    assert.deepEqual(did, { origin: 'null', kinds: ['module', 'classic', 'classic'], first: ['DedicatedWorkerGlobalScope\n', '42\n'], stopped: true, after: '1\n' });
  } finally {
    await tab.close();
  }
});

test("when Python doesn't load, Try again loads it once it can, and the guess is checked", { timeout: 120000 }, async () => {
  const tab = await newTab({ viewport: { width: 900, height: 900 }, reducedMotion: 'reduce' });
  try {
    flaky.down = true;
    await tab.addInitScript(`globalThis.__PYTHON_BASE__ = ${JSON.stringify(`${base}flaky/`)};`);
    await tab.goto(`${base}lesson.html`);
    await tab.waitForSelector('html[data-ready]');
    await jump('predict-list', tab);
    const down = now(tab).locator('.py-down');
    await down.waitFor({ timeout: 60000 });
    await now(tab).locator('.code-guess').fill('4 pear');
    assert.equal(await primary(tab).textContent(), 'Check without running', 'no Run to check while Python is not loaded');
    flaky.down = false;
    await down.getByRole('button', { name: 'Try again' }).click();
    assert.ok(await down.isHidden(), 'the notice goes while Python loads again');
    assert.equal(await primary(tab).textContent(), 'Run to check', 'and the step runs its code again');
    await tab.waitForFunction(() => !document.querySelector('.step[data-state="now"] .status').textContent, null, { timeout: 90000 });
    assert.ok(await down.isHidden());
    assert.equal(await primary(tab).getAttribute('aria-disabled'), null, 'Run to check is on');
    await primary(tab).click();
    await now(tab).locator('.band').waitFor({ timeout: 30000 });
    assert.match(await now(tab).locator('.band').textContent(), /^Correct/);
  } finally {
    flaky.down = false;
    await tab.close();
  }
});

test('when Python breaks under the code, Check marks nothing, says so, and the next Check runs in a fresh Python', { timeout: 180000 }, async () => {
  const tab = await newTab({ viewport: { width: 900, height: 900 }, reducedMotion: 'reduce' });
  try {
    await tab.addInitScript(`globalThis.__PYTHON_BASE__ = ${JSON.stringify(base)};`);
    await tab.goto(`${base}lesson.html`);
    await tab.waitForSelector('html[data-ready]');
    await jump('squares', tab);
    const edit = now(tab).locator('.code-edit');
    const status = now(tab).locator('.status');
    // Run (not marked) breaks Pyodide itself, as a fatal error inside it would: every later call into it throws.
    await edit.fill('import pyodide_js\npyodide_js.setStdout = None');
    await now(tab).getByRole('button', { name: 'Run', exact: true }).click();
    await settled(90000, tab);
    // Check on the right code: Python stops under it, which is not the student's doing. Nothing is marked.
    await edit.fill('for n in range(1, 6):\n    print(n * n)');
    await primary(tab).click();
    await tab.waitForFunction(() => /^Python stopped/.test(document.querySelector('.step[data-state="now"] .status').textContent), null, { timeout: 30000 });
    assert.doesNotMatch(await status.textContent(), /\.\./, 'one full stop');
    assert.ok(await now(tab).locator('.band').isHidden(), 'no verdict');
    await jump('alias', tab);
    assert.equal(await went('squares', tab), 'not tried', 'nothing recorded');
    await jump('squares', tab);
    // The next Check starts Python afresh and marks the code.
    await primary(tab).click();
    await now(tab).locator('.band').waitFor({ timeout: 90000 });
    assert.match(await now(tab).locator('.band').textContent(), /^Correct/);
  } finally {
    await tab.close();
  }
});

// On the page itself a lesson's Python could read the student's answers and send messages as theirs.
test('where no worker can be made there is no Python: nothing of it runs on the page, and the step can be checked in the chat', { timeout: 60000 }, async () => {
  const tab = await newTab({ viewport: { width: 900, height: 900 }, reducedMotion: 'reduce' });
  const asked = [];
  tab.on('request', (r) => /pyodide/.test(r.url()) && asked.push(r.url()));
  try {
    await tab.addInitScript(`globalThis.__PYTHON_BASE__ = ${JSON.stringify(base)};`);
    await tab.goto(`${base}strict/lesson.html`);
    await tab.waitForSelector('html[data-ready]');
    await jump('predict-list', tab);
    await now(tab).getByText(/can’t run in this app/).waitFor({ state: 'attached', timeout: 10000 }); // folded away, under Details
    await now(tab).locator('.code-guess').fill('1');
    await now(tab).getByRole('button', { name: 'Check without running', exact: true }).waitFor();
    assert.deepEqual(asked, []);
    assert.equal(await tab.evaluate(() => typeof globalThis.loadPyodide), 'undefined');
  } finally {
    await tab.close();
  }
});

test('nothing went wrong on the page', () => {
  assert.deepEqual(errors, []);
});
