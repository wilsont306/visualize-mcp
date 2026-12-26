// npm run test:host (with the other page-tests/host*.js files)
//
// What learners hit on the lesson page, put right. The run's columns pass under what sticks to the view's ends, which stays
// on top.
// Under the chat's cap, How sure and the answer after a check come into view, and the "needs more room" line moves
// nothing. A "Go over these" row gives a fresh try. A practice problem offers its worked solution where the band says so.
// The recap asks for the goal itself, and counts in plain words. A round to trace always changes the list. A reason rated
// "I had it" counts as explained, not as right.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { useHost, results, load, openHost, until, now, primary, label, press, opened, shoot, at, toStep, client, SHOTS, steady, toQuestions, went, checkAs, recapOf } from './harness.js';
import { trace, freshArray } from '../src/engines/algorithms.js';
import { rng, hashSeed } from '../src/page/sketch/random.js';
import { PYTHON } from '../src/page/python.js';

useHost();

// The Python lesson too, for its quiz, its practice and its code steps.
before(async () => {
  const ex = await load('python-basics');
  const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
  assert.notEqual(saved.isError, true, saved.content?.[0]?.text);
  const args = { research: saved.structuredContent.research, lesson: ex.lesson };
  const taught = await client.callTool({ name: 'teach', arguments: args });
  assert.notEqual(taught.isError, true, taught.content?.[0]?.text);
  results.python = { args, result: taught };
});

// Pyodide's files, as page-tests/python.js gets them: from npm the first time.
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const VERSION = PYTHON.base.match(/pyodide@([^/]+)\//)[1];
function pyodide() {
  const dir = join(ROOT, 'node_modules', '.cache', `pyodide-${VERSION}`);
  const pkg = join(dir, 'package');
  if (!existsSync(join(pkg, 'pyodide.mjs'))) {
    mkdirSync(dir, { recursive: true });
    execFileSync('npm', ['pack', `pyodide@${VERSION}`, '--silent'], { cwd: dir, shell: process.platform === 'win32' });
    execFileSync('tar', ['-xzf', readdirSync(dir).find((f) => f.endsWith('.tgz'))], { cwd: dir });
  }
  return pkg;
}
const TYPES = { mjs: 'text/javascript', js: 'text/javascript', wasm: 'application/wasm', json: 'application/json', zip: 'application/zip' };

const FULL = { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'] };
// Claude caps an inline view at a height and clips the rest; on a phone, the same, at 390px wide.
const CAP = 600;
const CAPPED = { ...FULL, containerDimensions: { maxHeight: CAP } };
const PHONE = { ...CAPPED, platform: 'mobile', deviceCapabilities: { touch: true, hover: false } };
const SIZES = [[760, CAPPED], [390, PHONE]];

const lessonOf = (name) => results[name].result.structuredContent.lesson;
const blockOf = (name, type) => lessonOf(name).blocks.find((b) => b.type === type);
// The step's number in the lesson, and its chip (the goal's chip is 0).
const n = (name, id) => lessonOf(name).blocks.findIndex((b) => b.id === id) + 1;
const chip = (frame, k) => frame.locator('#chips .chip').nth(k);
const markOf = async (frame, k) => (await chip(frame, k).locator('.disc').getAttribute('class')).trim();
// What the review asks for a question: its new case where the lesson gives one, else the question again.
const asked = (q) => q.again ?? q;
const errors = (seen) => seen.errors.filter((e) => !/jsdelivr|pyodide|Failed to load resource|dynamically imported module/i.test(e));
const words = (s) => s.replace(/\s+/g, ' ').trim();

// Opens a lesson in the stand-in host, as teach gave it or changed (given to the page past the server's check). With
// python, the frame gets Python from the local copy in place of the CDN; without, the CDN is refused at once.
async function show(name, { lesson = null, context = FULL, width = 760, python = false } = {}) {
  const host = await openHost({ message: { text: {} }, updateModelContext: { text: {} } }, context, { width, touch: width < 500 });
  if (python) {
    const dir = pyodide();
    await host.tab.context().route(/cdn\.jsdelivr\.net\/npm\/pyodide@[^/]+\//, async (route) => {
      const file = new URL(route.request().url()).pathname.split('/').pop();
      const headers = { 'access-control-allow-origin': '*' };
      try {
        await route.fulfill({ body: await readFile(join(dir, file)), contentType: TYPES[file.split('.').pop()] ?? 'application/octet-stream', headers });
      } catch {
        await route.fulfill({ status: 404, headers });
      }
    });
  } else await host.tab.route(/cdn\.jsdelivr\.net/, (route) => route.abort());
  const { args, result } = results[name];
  await host.bridge.sendToolInput({ arguments: lesson ? { ...args, lesson } : args });
  await host.bridge.sendToolResult(lesson ? { ...result, structuredContent: { ...result.structuredContent, lesson } } : result);
  await opened(host.frame);
  return host;
}

// The page's height as it asks for it, measured as host-fit.js does: the bottom of its last part, and the column's
// padding under it.
const content = (frame) =>
  frame.evaluate(() => {
    const nb = document.getElementById('nb');
    const bottom = Math.max(...[...nb.children].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect().bottom));
    return Math.ceil(bottom + scrollY + parseFloat(getComputedStyle(nb).paddingBottom));
  });
// The frame as the chat leaves it: the page has asked for its height, the frame is that tall up to the cap, and the page
// has stopped scrolling in it.
async function settled({ tab, frame, seen }, cap = CAP) {
  let last = null;
  await until(
    async () => {
      const state = { asked: seen.sizes.at(-1), shows: await content(frame), height: Math.round((await tab.locator('#f').boundingBox()).height), y: await frame.evaluate(() => scrollY) };
      const still = last && last.y === state.y && last.height === state.height;
      last = state;
      return Math.abs(state.asked - state.shows) <= 4 && Math.abs(state.height - Math.min(state.asked, cap)) <= 1 && still ? state : null;
    },
    Boolean,
    'the frame to fit the page',
  );
}
// Where parts of the open card are in the frame ({ top, bottom }, or null when not shown), and what of the frame the
// student sees: all of it, in the chat, where nothing sticks.
const where = (frame, parts) =>
  frame.evaluate((parts) => {
    const card = document.querySelector('.step[data-state="now"]');
    const box = (node) => {
      if (!node || !node.getClientRects().length) return null;
      const r = node.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom) };
    };
    return { seen: { top: 0, foot: innerHeight }, ...Object.fromEntries(Object.entries(parts).map(([name, sel]) => [name, box(card.querySelector(sel))])) };
  }, parts);
const inSight = (w, ...names) => {
  for (const name of names) assert.ok(w[name] && w[name].top >= w.seen.top - 1 && w[name].bottom <= w.seen.foot + 1, `${name} in view: ${JSON.stringify(w[name])}, where the student sees ${w.seen.top} to ${w.seen.foot}`);
};
// What the frame shows the student, as it is, saved when SHOTS names a folder.
async function shootView(tab, name) {
  if (!SHOTS) return;
  await tab.screenshot({ path: join(SHOTS, `${name}.png`), clip: await tab.locator('#f').boundingBox() });
}

// A quiz question answered: the option with exactly these words picked, then Check, as "Think so" where How sure is
// asked.
async function answer(frame, text) {
  await now(frame).locator('.opts').getByText(text, { exact: true }).click();
  await press(frame);
}
// A quiz question missed twice, so the answer shows: wrong, Try again, wrong again.
async function missTwice(frame, q) {
  const wrong = q.options[q.answer === 0 ? 1 : 0];
  await answer(frame, wrong);
  assert.match(await now(frame).locator('.band').textContent(), /^Not quite/);
  await press(frame); // Try again
  await answer(frame, wrong);
  assert.deepEqual(await now(frame).locator('.band .band-h').allTextContents(), ['Not quite', 'The answer']);
}
const tally = async (frame) => (await recapOf(frame)).tally;
const named = (example, id) => `${n(example, id)}. ${lessonOf(example).blocks.find((b) => b.id === id).title}`;

test("what stays in view as the run scrolls stays on top: in a side panel the card's foot over the columns and the rail beside them, on a phone the head and the foot over them; their buttons still answer", { timeout: 90000 }, async () => {
  const filled = { displayMode: 'fullscreen', availableDisplayModes: ['inline', 'fullscreen'] };
  for (const [width, context] of [[620, filled], [390, { ...filled, platform: 'mobile', deviceCapabilities: { touch: true, hover: false } }]]) {
    const { tab, frame, seen, setContext } = await show('quicksort', { context, width });
    try {
      await press(frame); // Start
      await press(frame); // Watch it run
      assert.equal(await at(frame), 'step-run');
      // A view that ends just under the middle of the tallest column.
      const height = await frame.evaluate(() => {
        const tallest = [...document.querySelectorAll('.step[data-state="now"] .bars .bar')].map((e) => e.getBoundingClientRect()).reduce((a, b) => (b.height > a.height ? b : a));
        return Math.round((tallest.top + tallest.bottom) / 2 + scrollY + 40);
      });
      await tab.setViewportSize({ width, height });
      setContext({});
      await until(() => frame.evaluate(() => innerHeight), (h) => h === height, 'the frame to fill the view');
      await steady(frame);
      // The column goes behind the foot from the page's top, and once scrolled up, behind a phone's head. Points across
      // what sticks there, or down the rail beside the columns, are its own, and not a column's.
      const hits = await frame.evaluate(() => {
        const cols = [...document.querySelectorAll('.step[data-state="now"] .bars .bar')];
        const tallest = cols.reduce((a, b) => (b.offsetHeight > a.offsetHeight ? b : a));
        const phone = innerWidth < 600;
        const foot = document.querySelector('.step[data-state="now"] .acts');
        const hit = (kept, down) => {
          scrollTo(0, down);
          const [b, t] = [kept, tallest].map((e) => e.getBoundingClientRect());
          const rail = kept.id === 'ol-box';
          const points = Array.from({ length: 40 }, (_, k) => (rail ? [b.left + b.width / 2, b.top + 2 + ((b.height - 4) * k) / 39] : [b.left + 2 + ((b.width - 4) * k) / 39, b.top + b.height / 2]));
          return {
            what: kept.id || kept.className,
            scrolled: scrollY,
            kept: b.top >= 0 && b.bottom <= innerHeight,
            meets: rail ? t.top < 10 && b.right < t.left : t.top < b.bottom && t.bottom > b.top,
            missed: points.filter(([x, y]) => !kept.contains(document.elementFromPoint(x, y))).length,
          };
        };
        return [hit(foot, 0), hit(document.getElementById(phone ? 'head' : 'ol-box'), tallest.getBoundingClientRect().top + scrollY - 4)];
      });
      assert.ok(hits[1].scrolled > 100, `${width}px: the page scrolled`);
      for (const { what, kept, meets, missed } of hits) {
        const said = `${width}px, ${what}`;
        assert.ok(kept, `${said}: still in view`);
        assert.ok(meets, `${said}: ${what === 'ol-box' ? 'the column is at the top of the view, beside it' : 'the column goes behind it'}`);
        assert.equal(missed, 0, `${said}: every point there answers for it, not for a column (${missed} of 40 did not)`);
      }
      const main = await primary(frame).evaluate((b) => {
        const r = b.getBoundingClientRect();
        return b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
      });
      assert.ok(main, `${width}px: the main button is there to press`);
      // The steps by name are one press away there: Contents from the head's track on a phone, from the rail's own button
      // wider.
      await frame.locator(width < 600 ? '#segs' : '#map-btn').click({ timeout: 3000 });
      assert.ok(await frame.locator(width < 600 ? '#map-list .t' : '#chips .t').filter({ visible: true }).count(), `${width}px: the steps by name`);
      assert.deepEqual(errors(seen), []);
    } finally {
      await tab.close();
    }
  }
});

test('under the cap, How sure and the answer after a check come into view, and the "needs more room" line moves nothing', { timeout: 120000 }, async () => {
  const q = blockOf('quicksort', 'quiz').questions[0];
  const wrong = q.answer === 0 ? 1 : 0;
  for (const [width, context] of SIZES) {
    const host = await show('quicksort', { context, width });
    const { tab, frame, seen } = host;
    try {
      await toQuestions(frame);
      assert.equal(await at(frame), 'step-check');
      await settled(host);
      // At 760px the question fits under the chat's cap with room to spare (the steps are down the side, not in a row
      // above the card). So there the cap is put just under the card's foot: How sure takes no more room, in Skip's place,
      // and what a check says then takes the step past it.
      let cap = CAP;
      if (width === 760) {
        cap = (await frame.evaluate(() => Math.ceil(document.querySelector('.step[data-state="now"]').getBoundingClientRect().bottom + scrollY))) + 10;
        host.setContext({ containerDimensions: { maxHeight: cap } });
        await settled(host, cap);
        assert.ok(await frame.locator('#room').isHidden(), 'the question fits under the cap');
      }
      const option = `.opts > .opt:nth-child(${wrong + 1})`;
      const before = await where(frame, { option });
      await now(frame).locator(option).click();
      await settled(host, cap);
      // How sure comes into view, whole, with Check; what was just picked is not pushed down.
      const sure = await where(frame, { option, sure: '.sure', go: '[data-primary]' });
      inSight(sure, 'sure', 'go');
      const stays = (now, when) => assert.ok(now.option.top <= before.option.top + 1, `${width}px, ${when}: the option picked stays put or moves up, not down: ${before.option.top} then ${now.option.top}`);
      stays(sure, 'picked');
      if (width === 760) assert.ok(await frame.locator('#room').isHidden(), 'and the question still fits');
      // Checked as Think so: what it says and the button after it come into view (at 760 the line comes now).
      await checkAs(frame, 'Think so');
      assert.match(await now(frame).locator('.band').textContent(), /^Not quite/);
      await settled(host, cap);
      const said = await where(frame, { option, band: '.band', go: '[data-primary]' });
      inSight(said, 'band', 'go');
      stays(said, 'checked');
      if (width === 760) assert.ok(await frame.locator('#room').isVisible(), 'the step now needs more room, and says so');
      assert.equal(await label(frame), 'Try again');
      assert.deepEqual(errors(seen), []);
    } finally {
      await tab.close();
    }
  }
});

test('under the cap, a code step shows what its check says, and Check, without scrolling', { timeout: 180000 }, async () => {
  for (const [width, context] of SIZES) {
    const host = await show('python', { context, width, python: true });
    const { tab, frame, seen } = host;
    try {
      await press(frame); // Start
      await toStep(frame, n('python', 'squares')); // the change-it exercise
      assert.equal(await at(frame), 'step-squares');
      await settled(host);
      await now(frame).locator('.code-edit').fill('for n in range(1, 5):\n    print(n * n)');
      await press(frame); // Check
      await until(() => now(frame).locator('.band').isVisible(), Boolean, 'the band', 120000);
      assert.match(await now(frame).locator('.band').textContent(), /Not quite.*It should print/s);
      await settled(host);
      inSight(await where(frame, { band: '.band', go: '[data-primary]' }), 'band', 'go');
      if (width === 760) await shootView(tab, 'walk-page-band');
      assert.deepEqual(errors(seen), []);
    } finally {
      await tab.close();
    }
  }
});

test('under the cap, an answer taller than the view shows from its top', { timeout: 90000 }, async () => {
  const lesson = structuredClone(lessonOf('quicksort'));
  const problem = lesson.blocks.find((b) => b.type === 'practice').problems[1];
  delete problem.hint;
  problem.solution = Array.from({ length: 8 }, (_, k) => `Step ${k + 1}: in a range that is already in order, the last number is the largest, so it is the pivot. Every other number is smaller and stays on its left, none goes to its right, and the split removes only the pivot.`);
  const host = await show('quicksort', { lesson, context: PHONE, width: 390 });
  const { tab, frame, seen } = host;
  try {
    await toQuestions(frame);
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click(); // the quiz
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click(); // problem 1
    for (const said of ['all of them', 'most of them']) {
      await now(frame).locator('.answer').fill(said);
      await now(frame).locator('.answer').press('Enter');
    }
    const hint = now(frame).getByRole('button', { name: 'Need a hint?' });
    if (await hint.count()) await hint.click();
    await now(frame).getByRole('button', { name: 'Show solution' }).click();
    assert.match(await now(frame).locator('.comment').last().textContent(), /^Worked solution/);
    await settled(host);
    const w = await where(frame, { solution: '.comment:last-child' });
    assert.ok(w.solution.bottom - w.solution.top > w.seen.foot - w.seen.top, `it is taller than the view: ${JSON.stringify(w)}`);
    assert.ok(w.solution.top >= w.seen.top && w.solution.top <= w.seen.top + 16, `its top is at the top of the view: ${JSON.stringify(w)}`);
    assert.deepEqual(errors(seen), []);
  } finally {
    await tab.close();
  }
});

test('Go over these gives a fresh try at what is still to put right, a skipped review card too; what was not tried goes to its step', { timeout: 90000 }, async () => {
  const host = await show('quicksort');
  const { tab, frame, seen } = host;
  try {
    const q = blockOf('quicksort', 'quiz').questions[0];
    // Straight to the questions: the quiz missed twice, both problems right, then the quiz's review card skipped.
    await toQuestions(frame);
    await missTwice(frame, q);
    await press(frame); // Continue
    await now(frame).locator('.answer').fill('15');
    await press(frame);
    await press(frame); // Next problem
    await now(frame).locator('.answer').fill('none');
    await press(frame);
    assert.match(await now(frame).locator('.band').textContent(), /^Correct/);
    await press(frame); // Continue: to the review
    assert.equal(await at(frame), 'step-check-0-review');
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.equal(await at(frame), 'step-recap');

    // The quiz is still to put right: its row tries it again. What was not tried is a step to go to.
    const untried = ['run', 'idea', 'vs'].map((id) => named('quicksort', id));
    assert.deepEqual((await recapOf(frame)).lists, { 'Go over these': [`${named('quicksort', 'check')} | You said “${q.options[q.answer === 0 ? 1 : 0]}”. | Not quite`], 'Not done yet': untried });
    assert.deepEqual(await now(frame).locator('.look-again .btn-row').evaluateAll((rows) => rows.map((r) => r.title)), ['Try again', 'Go to step 2', 'Go to step 1', 'Go to step 4']);
    assert.equal(await tally(frame), '2 correct 1 not quite 1 not tried');
    await shoot(tab, frame, 'walk-page');
    await now(frame).locator('.look-again .btn-row').first().click();

    // A fresh card, open to answer: nothing marked, nothing locked.
    assert.equal(await at(frame), 'step-check-0-review');
    assert.ok(await now(frame).locator('.band').isHidden(), 'no answer shown yet');
    assert.equal(await now(frame).locator('.opt input:disabled').count(), 0, 'every option can be picked');
    assert.deepEqual(await now(frame).locator('.acts .sec button').allTextContents(), ['Skip']);
    await answer(frame, asked(q).options[asked(q).answer]);
    assert.match(await now(frame).locator('.band').textContent(), /^Correct/);
    await press(frame); // Continue: back to the recap
    assert.equal(await at(frame), 'step-recap');

    // Put right: the recap and the marks follow, as after any review.
    assert.equal(await tally(frame), '2 correct 1 answered right in the review 1 not tried');
    assert.deepEqual((await recapOf(frame)).lists, { 'Not done yet': untried });
    assert.equal(await markOf(frame, n('quicksort', 'check')), 'disc right');
    assert.deepEqual(errors(seen), []);
  } finally {
    await tab.close();
  }
});

test('a question missed again in the review comes back fresh from the recap, then Continue goes back to the recap', { timeout: 90000 }, async () => {
  const host = await show('python');
  const { tab, frame, seen } = host;
  try {
    const [q1, q2, q3, q4] = blockOf('python', 'quiz').questions;
    await press(frame); // Start
    await toStep(frame, n('python', 'check'));
    // The first two missed, the last two right.
    for (const q of [q1, q2]) {
      await missTwice(frame, q);
      await press(frame); // Next question
    }
    for (const q of [q3, q4]) {
      await answer(frame, q.options[q.answer]);
      await press(frame);
    }
    await toStep(frame, -1);
    assert.equal(await label(frame), 'Review the 2');
    await press(frame);
    // In the review: the first missed twice again, the second (a new case) put right.
    assert.equal(await at(frame), 'step-check-0-review');
    await missTwice(frame, asked(q1));
    await press(frame);
    assert.equal(await at(frame), 'step-check-1-review');
    await answer(frame, asked(q2).options[asked(q2).answer]);
    await press(frame);
    assert.equal(await at(frame), 'step-recap');
    const reviews = () => frame.evaluate(() => [...document.querySelectorAll('#steps > .step')].map((s) => s.id).filter((id) => id.endsWith('-review')));
    assert.deepEqual(await reviews(), ['step-check-0-review', 'step-check-1-review']);
    // The one row says which of the four questions it is, what was answered the first time, and that it was missed again.
    assert.deepEqual((await recapOf(frame)).lists['Go over these'], [`${named('python', 'check')} | Question 1: you said “${q1.options[q1.answer === 0 ? 1 : 0]}”. Missed in the review. | Not quite`]);
    assert.equal(await tally(frame), '2 correct 1 not quite 1 answered right in the review 8 not tried');

    // Its row: a fresh card for the first, in place of the finished one; then straight back to the recap, past the
    // second, which is done.
    await now(frame).locator('.look-again .btn-row').first().click();
    assert.equal(await at(frame), 'step-check-0-review');
    assert.equal(await now(frame).locator('.opt input:disabled').count(), 0, 'a fresh card');
    assert.deepEqual(await reviews(), ['step-check-0-review', 'step-check-1-review'], 'the card in place of the old one');
    await answer(frame, asked(q1).options[asked(q1).answer]);
    assert.match(await now(frame).locator('.band').textContent(), /^Correct/);
    await press(frame);
    assert.equal(await at(frame), 'step-recap');
    assert.equal(await tally(frame), '2 correct 2 answered right in the review 8 not tried');
    assert.equal(await markOf(frame, n('python', 'check')), 'disc right');
    assert.match(await went(frame, 'step-check'), /2 of 4 right first time · 2 right in review/);
    await until(() => seen.context, (c) => c.some((t) => /"review":\["quiz in \\"check\\" #1: right"/.test(t)), 'the review in the context');
    assert.deepEqual(errors(seen), []);
  } finally {
    await tab.close();
  }
});

test('a practice problem offers its worked solution once its hint was read, and after one miss when it has none; the band says so only then', { timeout: 90000 }, async () => {
  const solution = 'The worked solution is there when you want it.';
  const quick = await show('quicksort');
  try {
    const { frame, seen } = quick;
    await toQuestions(frame);
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click(); // the quiz
    // Problem 1 has a hint: the hint first, after a second miss too, and the solution once it was read.
    await now(frame).locator('.answer').fill('14');
    await press(frame);
    assert.deepEqual(await now(frame).locator('.acts .sec button').allTextContents(), ['Need a hint?']);
    assert.ok(!(await now(frame).locator('.band').textContent()).includes(solution), 'no word of a solution that is not offered');
    await now(frame).locator('.answer').fill('16');
    await press(frame);
    assert.deepEqual(await now(frame).locator('.acts .sec button').allTextContents(), ['Need a hint?'], 'it stays until it was read');
    assert.ok(!(await now(frame).locator('.band').textContent()).includes(solution));
    await now(frame).getByRole('button', { name: 'Need a hint?' }).click();
    assert.deepEqual(await now(frame).locator('.acts .sec button').allTextContents(), ['Show solution']);
    await now(frame).getByRole('button', { name: 'Show solution' }).click();
    assert.deepEqual(await now(frame).locator('.band .band-h').allTextContents(), ['Not quite', 'Worked solution'], 'under what was said of the answer');
    assert.deepEqual(errors(seen), []);
  } finally {
    await quick.tab.close();
  }
  const py = await show('python');
  try {
    const { frame, seen } = py;
    const p4 = blockOf('python', 'practice').problems[3];
    assert.equal(p4.hint, undefined, 'problem 4 has no hint');
    await press(frame);
    await toStep(frame, n('python', 'practice'));
    for (let k = 0; k < 3; k++) await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.match(await now(frame).locator('.q').textContent(), /colors\[-2\]/);
    // No hint: the solution after the first miss.
    await now(frame).locator('.answer').fill('navy');
    await press(frame);
    assert.match(await now(frame).locator('.band').textContent(), /^Not quite/);
    assert.deepEqual(await now(frame).locator('.acts .sec button').allTextContents(), ['Show solution']);
    assert.ok((await now(frame).locator('.band').textContent()).includes(solution));
    assert.deepEqual(errors(seen), []);
  } finally {
    await py.tab.close();
  }
});

test('the recap asks for the goal itself, first, and sends the goal with the answer', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await show('quicksort');
  try {
    const { goal } = lessonOf('quicksort');
    await press(frame);
    await toStep(frame, -1);
    assert.equal(await at(frame), 'step-recap');
    const recap = now(frame);
    // The goal with a question, then straight away the box to answer it in, open.
    const asks = `Your goal: ${goal} How would you teach it to a friend?`;
    const box = recap.locator('.body > .explain-back:first-child');
    assert.equal(words(await box.locator('h3').textContent()), 'Explain it in your own words');
    assert.equal(words(await box.locator('h3 + p').textContent()), asks);
    assert.equal(await box.locator('h3 + p + textarea').count(), 1, 'the box comes right after the goal');
    // The text box asks for the goal, not "what it is, and how it works".
    const text = recap.getByRole('textbox', { name: `Explain it in your own words ${asks}`, exact: true });
    assert.ok(await text.isVisible(), 'the text box is named by the goal');
    assert.doesNotMatch(await box.textContent(), /what is it, and how does it work/i);
    await text.fill('Each partition takes the largest as its pivot, so it peels off one item, and n items take about n²/2 comparisons.');
    await recap.getByRole('button', { name: 'Send to Claude' }).click();
    await until(() => seen.messages, (m) => m.length === 1, 'the answer sent');
    assert.ok(seen.messages[0].includes(goal), 'the tutor hears what the goal was');
    assert.match(seen.messages[0], /peels off one item/);
    assert.match(seen.messages[0], /Don't rewrite it for me/);
    assert.deepEqual(errors(seen), []);
  } finally {
    await tab.close();
  }
});

test('the recap says a goal as the lesson has it, with a question that fits any: to say, to work out, to tell two things apart, in another language', { timeout: 90000 }, async () => {
  const [note] = lessonOf('quicksort').blocks;
  const goals = [
    ['Say what a Python function that calls itself prints, by following it line by line.'],
    ['Tell the light reactions from the Calvin cycle, and predict what one does when the other stops.'],
    ['Work out how likely someone is to be sick after a positive test, with Bayes’ theorem', '.'],
    ['说明植物怎样用光制造食物。'],
  ];
  for (const [goal, stop = ''] of goals) {
    const { tab, frame, seen } = await show('quicksort', { lesson: { topic: 'Any', goal, blocks: [note] } });
    try {
      await press(frame);
      await toStep(frame, -1);
      assert.equal(words(await now(frame).locator('#explain-goal').textContent()), `Your goal: ${goal}${stop} How would you teach it to a friend?`);
      assert.deepEqual(errors(seen), []);
    } finally {
      await tab.close();
    }
  }
});

test('the recap counts in plain words, without "right when sure", and its rows wrap rather than cut off', { timeout: 90000 }, async () => {
  const { tab, frame, seen } = await show('quicksort', { context: PHONE, width: 390 });
  try {
    const q = blockOf('quicksort', 'quiz').questions[0];
    await toQuestions(frame);
    // The quiz wrong and sure of it, then wrong again; the first problem right, the second skipped, and both review
    // cards skipped.
    const wrong = q.options[q.answer === 0 ? 1 : 0];
    await now(frame).locator('.opts').getByText(wrong, { exact: true }).click();
    await checkAs(frame, 'Sure');
    await press(frame); // Try again
    await now(frame).locator('.opts').getByText(wrong, { exact: true }).click();
    await press(frame);
    await press(frame); // Continue
    await now(frame).locator('.answer').fill('15');
    await press(frame);
    await press(frame); // Next problem
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    for (let k = 0; k < 2; k++) await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.equal(await at(frame), 'step-recap');
    assert.equal(await tally(frame), '1 correct 1 not quite 1 skipped 1 not tried');
    assert.doesNotMatch(await now(frame).textContent(), /right when sure|fixed in review|right in review/);
    assert.deepEqual((await recapOf(frame)).lists['Go over these'], [`${named('quicksort', 'check')} | You said “${wrong}”. | Not quite`, `${named('quicksort', 'practice')} | Problem 2 | Skipped`]);
    // Each row's words show whole, over as many lines as they need.
    const cut = await now(frame).locator('.look-again .btn-row :is(.t, .caption, .result)').evaluateAll((parts) => parts.filter((s) => s.scrollWidth > s.clientWidth + 1 || getComputedStyle(s).textOverflow === 'ellipsis').map((s) => s.textContent));
    assert.deepEqual(cut, [], 'no row cut short');
    assert.deepEqual(errors(seen), []);
  } finally {
    await tab.close();
  }
});

test('a round to trace by hand always changes the list, so copying the question is never the answer', { timeout: 90000 }, async () => {
  // A topic whose review problem was, before, a list the round leaves as it is: its pivot, the last number, the largest.
  // The review's problem comes from the lesson's topic, so it is the same on every load.
  const lesson = structuredClone(lessonOf('quicksort'));
  for (let k = 0; ; k++) {
    const first = freshArray(6, rng(hashSeed(`Quicksort ${k}:run:0:review`)));
    if (first.at(-1) === Math.max(...first)) {
      lesson.topic = `Quicksort ${k}`;
      break;
    }
  }
  const { tab, frame, seen } = await show('quicksort', { lesson });
  try {
    await press(frame);
    await press(frame);
    assert.equal(await at(frame), 'step-run');
    // The run's practice missed twice, so it comes back in the review.
    await now(frame).getByRole('button', { name: 'Try one yourself' }).click();
    const list = async () => (await now(frame).locator('.q').first().textContent()).match(/\[([\d, ]+)\]/)[1].split(', ').map(Number);
    const field = now(frame).getByLabel('Your answer');
    const shown = await list();
    const right = trace('quick', shown).rounds[0];
    const wrong = [shown, [...right].reverse(), right.slice(1).concat(right[0])].filter((a) => a.join() !== right.join());
    await field.fill(wrong[0].join(', '));
    await press(frame);
    await press(frame); // Try again
    await field.fill(wrong[1].join(', '));
    await press(frame);
    assert.deepEqual(await now(frame).locator('.band .band-h').allTextContents(), ['Not quite', 'The answer']);
    await toStep(frame, -1);
    await press(frame); // Review the 1
    assert.equal(await at(frame), 'step-run-0-review');
    const again = await list();
    const answer = trace('quick', again).rounds[0];
    assert.notDeepEqual(answer, again, `the round changes [${again.join(', ')}]`);
    assert.notEqual(again.at(-1), Math.max(...again), 'the pivot is not the largest');
    assert.deepEqual(errors(seen), []);
  } finally {
    await tab.close();
  }
});

test('a reason rated "I had it" counts as explained in the review, not as answered right', { timeout: 180000 }, async () => {
  const { tab, frame, seen } = await show('python', { python: true });
  try {
    await press(frame);
    await toStep(frame, n('python', 'predict-copy'));
    await now(frame).locator('.code-guess').fill('[70, 85, 90] [70, 85, 90]');
    await press(frame);
    await until(() => now(frame).locator('.band').isVisible(), Boolean, 'the band', 120000);
    assert.match(await now(frame).locator('.band').textContent(), /^Not quite/);
    await toStep(frame, -1);
    await press(frame); // Review the 1
    assert.equal(await at(frame), 'step-predict-copy-0-review');
    await now(frame).locator('textarea.reason').fill('backup was copied before the append');
    await press(frame); // Explain
    assert.equal(await label(frame), 'I had it');
    await press(frame);
    assert.equal(await at(frame), 'step-recap');
    assert.equal(await tally(frame), '1 explained in the review 11 not tried');
    assert.match(await went(frame, 'step-predict-copy'), /· 1 explained in review$/);
    await until(() => seen.context, (c) => c.some((t) => /"review":\["code in \\"predict-copy\\" #1: explained"/.test(t)), 'explained, for the tutor');
    assert.deepEqual(errors(seen), []);
  } finally {
    await tab.close();
  }
});
