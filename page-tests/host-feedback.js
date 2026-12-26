// node --test page-tests/host-feedback.js (also run by npm run test:host)
//
// Feedback that teaches: every checked answer says why the right answer is right (right, a second miss, Show answer,
// Skip in explain, a right practice answer), straight under the options, with the sources in its last line; what comes
// next goes under what was said, and How sure waits for an answer; focus moves on to the main button. The code block says why a prediction missed, from its line notes,
// and marks only the words that differ; its line card never says "null" and opens its note once the guess is in. The
// code checks run real Python (Pyodide) on a local server, as page-tests/python.js does.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import http from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { useHost, results, load, openHost, now, label, press, opened, shoot, at, browser, SHOTS, toQuestions, checkAs } from './harness.js';
import { buildLesson } from '../src/page.js';
import { PYTHON } from '../src/page/python.js';

useHost();

const quick = () => results.quicksort.result.structuredContent.lesson;
const question = () => quick().blocks.find((b) => b.type === 'quiz').questions[0];
const band = (frame) => now(frame).locator('.band');
// The comments under the answer, and the word each starts with.
const comments = (frame) => band(frame).locator(':scope > .comment');
const heads = (frame) => comments(frame).locator('.band-h').allTextContents();

// The quicksort lesson in the stand-in host, opened on its quiz. because: what the first question says in place of its own;
// change: what else is changed in the lesson first.
async function quiz(because, change = () => {}) {
  const host = await openHost({ updateModelContext: { text: {} } });
  const { args, result } = structuredClone(results.quicksort);
  if (because) result.structuredContent.lesson.blocks.find((b) => b.type === 'quiz').questions[0].because = because;
  change(result.structuredContent.lesson);
  await host.bridge.sendToolInput({ arguments: args });
  await host.bridge.sendToolResult(result);
  await opened(host.frame);
  await toQuestions(host.frame);
  assert.equal(await at(host.frame), 'step-check');
  return host;
}
// Where keyboard focus is: the open card's main button (by its label), or the tag of whatever else has it.
const focused = (frame) =>
  frame.evaluate(() => {
    const a = document.activeElement;
    return a?.matches('.step[data-state="now"] [data-primary]') ? (a.querySelector('.go-label') ?? a).textContent.replace('↵', '').trim() : a?.tagName ?? null;
  });

test('a right answer says why it is right, straight under the options, with the sources in its last line', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await quiz();
  try {
    const q = question();
    // Before a pick: the question, its options and Skip. How sure comes once there is an answer to be sure of.
    assert.ok(await now(frame).locator('.sure').isHidden(), 'no How sure row before a pick');
    assert.ok(await now(frame).getByRole('button', { name: 'Skip', exact: true }).isVisible(), 'Skip is there');
    await now(frame).locator('.opt').nth(q.answer).click();
    assert.ok(await now(frame).locator('.sure').isVisible(), 'How sure once an option is picked');
    assert.equal(await now(frame).getByRole('button', { name: 'Skip', exact: true }).count(), 0, 'in Skip’s place: the foot has two things at most');

    // Right, and sure: Correct, then why, first in the comment. Focus is on the main button, Continue now.
    await checkAs(frame, 'Sure');
    assert.equal(await focused(frame), 'Continue');
    assert.equal(await band(frame).locator('.band-h').textContent(), 'Correct');
    assert.equal(await band(frame).locator('.band-h + p').textContent(), `Why: ${q.because}`);
    // The fold of why each wrong answer is wrong shows it opens: a chevron after its words, which points down once open.
    const summary = band(frame).locator('summary');
    assert.equal(await summary.textContent(), 'Why each wrong answer is wrong');
    const marker = () => summary.evaluate((s) => {
      const words = document.createRange();
      words.selectNodeContents(s);
      const sign = getComputedStyle(s, '::after');
      return { size: [sign.width, sign.height], drawn: sign.clipPath.startsWith('polygon(') && sign.backgroundColor === getComputedStyle(s).color, turned: sign.transform, room: s.getBoundingClientRect().right - words.getClientRects()[0].right };
    });
    const shut = await marker();
    assert.deepEqual([shut.size, shut.drawn, shut.turned], [['16px', '16px'], true, 'none'], 'a chevron, pointing on');
    assert.equal(shut.room, 20, 'the chevron stands 4px after the words');
    await summary.click();
    assert.equal(await band(frame).locator('details li').count(), q.options.length - 1, 'one line for each wrong answer');
    assert.equal((await marker()).turned, 'matrix(0, 1, -1, 0, 0, 0)', 'pointing down while it is open');
    await summary.click();

    // The comment follows the options, and the fold and the sources share its last line.
    const [opts, b, fold, src] = await Promise.all(['.opts', '.comment', '.comment summary', '.cites'].map((sel) => now(frame).locator(sel).boundingBox()));
    const gap = b.y - (opts.y + opts.height);
    assert.ok(gap >= 0 && gap <= 20, `the comment comes straight after the options (gap ${gap}px)`);
    const middle = (box) => box.y + box.height / 2;
    assert.ok(Math.abs(middle(fold) - middle(src)) <= 1 && src.x >= fold.x + fold.width, `on one line: ${JSON.stringify({ fold, src })}`);
    assert.ok(src.y + src.height <= b.y + b.height && b.y + b.height - (fold.y + fold.height) <= 1, 'the last line of the comment');
    assert.equal(await now(frame).locator('.cites').count(), 1, 'the sources show once');
    await shoot(tab, frame, 'feedback');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a first miss keeps the answer back; a second miss shows the answer and why', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await quiz();
  try {
    const q = question();
    const wrong = q.answer === 0 ? 1 : 0;
    await now(frame).locator('.opt').nth(wrong).click();
    await checkAs(frame, 'Think so');
    assert.match(await band(frame).textContent(), /^Not quite/);
    assert.ok(!(await band(frame).textContent()).includes(q.because), 'no give-away before the second try');
    assert.doesNotMatch(await band(frame).textContent(), /it will stick/, 'no filler');
    assert.equal(await focused(frame), 'Try again');
    await press(frame);
    // The second try from the keyboard: Enter on the picked option checks it, and the option is then locked.
    await now(frame).locator('.opt').nth(wrong).click();
    await now(frame).locator('.opt input').nth(wrong).press('Enter');
    assert.deepEqual(await heads(frame), ['Not quite', 'The answer']);
    assert.equal(await comments(frame).first().locator('.band-h + p').textContent(), q.why[wrong], 'why theirs is wrong stays');
    assert.deepEqual(await comments(frame).last().locator(':scope > p').allTextContents(), ['The answer', q.options[q.answer], `Why: ${q.because}`], 'the answer, then why it is right');
    assert.equal(await focused(frame), 'Continue', 'focus left the locked option for Continue');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('Show answer says why the answer is right', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await quiz();
  try {
    const q = question();
    const wrong = q.answer === 0 ? 1 : 0;
    await now(frame).locator('.opt').nth(wrong).click();
    await checkAs(frame, 'Not sure');
    await now(frame).getByRole('button', { name: 'Need a hint?' }).click();
    assert.equal(await focused(frame), 'Try again', 'the hint button went away: focus is on Try again');
    await now(frame).getByRole('button', { name: 'Show answer' }).click();
    assert.deepEqual(await heads(frame), ['Not quite', 'The answer'], 'under what was said of the try, and the hint is over');
    assert.deepEqual(await comments(frame).last().locator(':scope > p').allTextContents(), ['The answer', q.options[q.answer], `Why: ${q.because}`]);
    assert.equal(await focused(frame), 'Continue');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('right but not sure: Skip on the explain box still says why it is right', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await quiz();
  try {
    const q = question();
    await now(frame).locator('.opt').nth(q.answer).click();
    await checkAs(frame, 'Not sure');
    assert.match(await band(frame).textContent(), /^Correct, but you weren’t sure/);
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.match(await band(frame).textContent(), /^Correct, but you weren’t sure/);
    assert.equal(await band(frame).locator('.band-h + p').textContent(), `Why: ${q.because} This question comes back at the end.`);
    assert.equal(await focused(frame), 'Continue');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('what is said after a reason that ends in a bracket or a quotation mark gets no second full stop', { timeout: 60000 }, async () => {
  for (const because of ['The last is the largest. (See step 2.)', 'Books say: “sorted is slow.”']) {
    const { tab, frame, seen } = await quiz(because);
    try {
      await now(frame).locator('.opt').nth(question().answer).click();
      await checkAs(frame, 'Not sure');
      await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
      assert.equal(await band(frame).locator('.band-h + p').textContent(), `Why: ${because} This question comes back at the end.`);
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('after a reason that ends in code with lines of its own, what comes next starts a line, with no full stop left in front of it', { timeout: 60000 }, async () => {
  const CODE = 'print(1)\n    print(2)';
  const reason = `It does the same as this:\n\`\`\`\n${CODE}\n\`\`\``;
  const { tab, frame, seen } = await quiz(reason, (lesson) => {
    lesson.blocks.find((b) => b.type === 'practice').problems[0].wrong = [30, 21].map((answer) => ({ answer, why: reason }));
  });
  // The words and the code, each by itself.
  const said = () => comments(frame).first().locator(':scope > .band-h + p').evaluate((p) => {
    const read = (node) => (node.nodeType === Node.TEXT_NODE || node.matches('pre, .later') ? [node.textContent] : [...node.childNodes].flatMap(read));
    return read(p).map((text) => text.trim()).filter(Boolean);
  });
  const later = (what) => `This ${what} comes back at the end.`;
  try {
    await now(frame).locator('.opt').nth(question().answer).click();
    await checkAs(frame, 'Not sure');
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.deepEqual(await said(), ['Why:', 'It does the same as this:', CODE, later('question')], 'why it is right');
    await press(frame); // on the test path, straight to the next check
    assert.equal(await at(frame), 'step-practice');
    // Wrong twice: that it comes back, then, with the hint taken, that the worked solution is there.
    await now(frame).locator('.answer').fill('30');
    await press(frame);
    assert.deepEqual(await said(), ['It does the same as this:', CODE, later('problem')], 'why it is wrong');
    await now(frame).getByRole('button', { name: 'Need a hint?' }).click();
    await now(frame).locator('.answer').fill('21');
    await press(frame);
    assert.deepEqual(await said(), ['It does the same as this:', CODE, 'The worked solution is there when you want it.']);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a right practice answer offers the worked solution, folded', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await quiz();
  try {
    const q = question();
    await now(frame).locator('.opt').nth(q.answer).click();
    await checkAs(frame, 'Think so');
    await press(frame); // Continue: on the test path, straight to the next check
    assert.equal(await at(frame), 'step-practice');
    const problem = quick().blocks.find((b) => b.type === 'practice').problems[0];
    await now(frame).locator('.answer').fill(String(problem.answer));
    await press(frame);
    assert.equal(await band(frame).locator('.band-h').textContent(), 'Correct');
    const fold = band(frame).locator('details');
    assert.equal(await fold.locator('summary').textContent(), 'Compare with the worked solution');
    assert.equal(await fold.getAttribute('open'), null, 'folded');
    assert.deepEqual(await fold.locator('li').allTextContents(), problem.solution);
    assert.equal(await label(frame), 'Next problem');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// ---- Code, with real Python ------------------------------------------------------------------------------------

const ROOT = fileURLToPath(new URL('../', import.meta.url));
// Pyodide's files, from npm the first time (as page-tests/python.js gets them).
function pyodide() {
  const version = PYTHON.base.match(/pyodide@([^/]+)\//)[1];
  const dir = join(ROOT, 'node_modules', '.cache', `pyodide-${version}`);
  const pkg = join(dir, 'package');
  if (!existsSync(join(pkg, 'pyodide.mjs'))) {
    mkdirSync(dir, { recursive: true });
    execFileSync('npm', ['pack', `pyodide@${version}`, '--silent'], { cwd: dir, shell: process.platform === 'win32' });
    execFileSync('tar', ['-xzf', readdirSync(dir).find((f) => f.endsWith('.tgz'))], { cwd: dir });
  }
  return pkg;
}
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm', json: 'application/json', zip: 'application/zip' };
let server, base;
before(async () => {
  const ex = await load('python-basics');
  for (const b of ex.lesson.blocks) if (b.type === 'code') delete b.because; // as a lesson made before there was one
  const r = ex.research;
  const html = await buildLesson({ brief: { topic: r.topic, kind: r.kind, sources: r.sources, references: [], safety: [] }, lesson: ex.lesson });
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
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${server.address().port}/`;
});
after(() => server?.close());

// The page as it sits inline in a chat, down to the end of what it shows, saved when SHOTS names a folder.
async function shootPage(page, name) {
  if (!SHOTS) return;
  await page.evaluate(() => scrollTo(0, 0));
  const bottom = await page.evaluate(() => Math.max(...[...document.querySelectorAll('#nb > *')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect().bottom)));
  await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true, clip: { x: 0, y: 0, width: 760, height: Math.ceil(bottom) + 24 } });
}

test('code: a wrong prediction says why from the line notes, marks only what differs, and the line card keeps up', { timeout: 180000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 760, height: 1000 }, deviceScaleFactor: SHOTS ? 2 : 1, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  try {
    await page.addInitScript(`globalThis.__PYTHON_BASE__ = ${JSON.stringify(base)}; globalThis.__DISPLAY__ = 'inline';`);
    await page.goto(`${base}lesson.html`);
    await page.waitForSelector('html[data-ready]');
    const ex = await load('python-basics');
    const block = (id) => ex.lesson.blocks.find((b) => b.id === id);
    const step = () => page.locator('.step[data-state="now"]');
    const reach = async (id) => {
      for (let k = 0; k < 20 && (await step().getAttribute('id')) !== `step-${id}`; k++) await step().locator('[data-primary]').click();
      assert.equal(await step().getAttribute('id'), `step-${id}`);
    };
    const card = () => step().locator('.line-card');
    const line = (k) => step().locator('.lang-panel:not([hidden]) .code-gutter .ln').nth(k - 1);
    const out = () => step().locator('.band');

    // A line with no note never shows "null", before the guess or in another language's tab.
    await reach('predict-list');
    await line(1).click();
    assert.match(await card().textContent(), /line 1\s*fruits = \['fig', 'kiwi', 'lime'\]/);
    assert.doesNotMatch(await card().textContent(), /null/);
    await step().getByRole('tab', { name: 'JavaScript' }).click();
    await line(1).click();
    assert.doesNotMatch(await card().textContent(), /null/);
    await step().getByRole('tab', { name: 'Python' }).click();
    // A line with a note, before the guess: the note waits, and says so.
    await line(2).click();
    assert.match(await card().textContent(), /Its note opens after your guess/);
    assert.doesNotMatch(await card().textContent(), /null/);

    // A right guess: Correct, with why it prints that folded away; the open card now shows its note.
    await step().locator('.code-guess').fill('4 pear');
    await step().locator('[data-primary]').click();
    await out().waitFor({ timeout: 120000 });
    assert.match(await out().textContent(), /^Correct/);
    const fold = out().locator('details');
    assert.equal(await fold.locator('summary').textContent(), 'Why it prints this');
    assert.equal(await fold.getAttribute('open'), null, 'folded on a right guess');
    const notes = block('predict-list').notes;
    assert.deepEqual(await fold.locator('p').allTextContents(), notes.map((n) => `Why, line ${n.line}: ${n.text.replace(/`/g, '')}`));
    assert.doesNotMatch(await card().textContent(), /opens after your guess/, 'the card is not stale');
    assert.match(await card().textContent(), /puts one item on the end of the list/, 'the open card shows its note now');

    // A wrong guess: the diff marks only the extra 90, and the line note says why, under it.
    await reach('predict-copy');
    const [note] = block('predict-copy').notes;
    await line(note.line).click();
    assert.match(await card().textContent(), /Its note opens after your guess/);
    await step().locator('.code-guess').fill('[70, 85, 90] [70, 85, 90]');
    await step().locator('[data-primary]').click();
    await out().waitFor({ timeout: 60000 });
    assert.match(await out().textContent(), /^Not quite/);
    const rows = out().locator('.diff > span:nth-child(even)');
    assert.deepEqual(await rows.nth(0).locator('mark').allTextContents(), [', 90'], 'your extra 90 is marked');
    assert.equal(await rows.nth(1).locator('mark').count(), 0, "nothing in Python's output is marked");
    assert.equal(await out().locator('.diff + p').textContent(), `Why, line ${note.line}: ${note.text.replace(/`/g, '')}`);
    assert.equal(await card().isVisible(), false, 'the note is said once: the card on its line has gone');
    await line(note.line).click();
    assert.equal(await card().isVisible(), true, 'and is there for a press');
    await shootPage(page, 'feedback-code');
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});
