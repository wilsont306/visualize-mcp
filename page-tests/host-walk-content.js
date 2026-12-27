// node --test page-tests/host-walk-content.js (npm run test:host runs it with the others)
//
// The example lessons teach where learners found gaps. The quicksort run can sort the same numbers already in order,
// or largest first, and shows the comparisons of each beside the first order's: 17 against 28 on the lesson's numbers,
// so its claim (a sorted list is the slow case) is seen, not taken on trust. An order or label question says why with
// its answer, as a choice question does. A diagram step says what to notice, under the drawing. The balisong how-to
// steps end with Try it: the whole move, 10 times, against a target of 8.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, load, openHost, until, now, label, press, opened, shoot, at, client, checkAs } from './harness.js';
import { trace } from '../src/engines/algorithms.js';

useHost();

// The Python lesson too, for its diagrams. Python itself is not loaded here: these tests run no code.
before(async () => {
  const ex = await load('python-basics');
  const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
  assert.notEqual(saved.isError, true, saved.content?.[0]?.text);
  const args = { research: saved.structuredContent.research, lesson: ex.lesson };
  const taught = await client.callTool({ name: 'teach', arguments: args });
  assert.notEqual(taught.isError, true, taught.content?.[0]?.text);
  results.python = { args, result: taught };
});

const CAPS = { openLinks: {}, message: { text: {} }, updateModelContext: { text: {} } };
const lessonOf = (name) => results[name].result.structuredContent.lesson;

// A lesson in the stand-in host, as teach gave it, or changed (given to the page directly, as a host keeping an older
// page would). hostContext: the chat's, e.g. a cap on the frame's height.
async function show(name, { lesson = null, hostContext } = {}) {
  const host = await openHost(CAPS, hostContext);
  await host.tab.route(/cdn\.jsdelivr\.net/, (route) => route.abort());
  const { args, result } = results[name];
  await host.bridge.sendToolInput({ arguments: lesson ? { ...args, lesson } : args });
  await host.bridge.sendToolResult(lesson ? { ...result, structuredContent: { ...result.structuredContent, lesson } } : result);
  await opened(host.frame);
  return host;
}

// ---- The run, on the same numbers in order and reversed ---------------------------------------------------------------

const card = (frame) => now(frame);
const more = (frame) => card(frame).locator('details.algo-more');
const count = async (frame) => (await card(frame).locator('.algo-controls .count').textContent()).trim();
const note = async (frame) => (await card(frame).locator('.algo-note').textContent()).trim();
const runs = (frame) => card(frame).locator('.algo-runs');
const shownBars = (frame) => card(frame).evaluate((c) => [...c.querySelectorAll('.bars .slot .v')].map((v) => Number(v.textContent)));
const focusedText = (frame) => frame.evaluate(() => document.activeElement?.textContent.trim() ?? null);
// Whether a part of the page is wholly in the frame's view: below the bar, where it sticks to the top (a phone).
const inSight = (loc) =>
  loc.evaluate((e) => {
    const r = e.getBoundingClientRect();
    const bar = document.getElementById('bar');
    const top = bar && !bar.hidden && getComputedStyle(bar).position === 'sticky' ? bar.getBoundingClientRect().bottom : 0;
    return r.height > 0 && r.top >= top - 1 && r.bottom <= innerHeight + 1;
  });
// Plays the run to its end, fast.
async function playToEnd(frame, steps) {
  await card(frame).getByRole('button', { name: 'Play' }).click();
  await until(() => count(frame), (t) => t.startsWith(`Move ${steps} of ${steps} `), `the run to reach move ${steps}`);
}
// The quicksort lesson at its run, with More controls open and the speed at Fast.
async function atRun(options) {
  const host = await show('quicksort', options);
  await press(host.frame); // Start
  await press(host.frame); // past the idea, to the run
  assert.equal(await at(host.frame), 'step-run');
  await more(host.frame).locator('summary').click();
  await more(host.frame).getByRole('radio', { name: 'Fast' }).click();
  return host;
}

const quickInput = () => lessonOf('quicksort').blocks.find((b) => b.type === 'algorithm').input;
const ascending = (a) => [...a].sort((x, y) => x - y);

test('In order and Reversed run the same numbers sorted and largest first, and the comparisons show 17 against 28', { timeout: 90000 }, async () => {
  const given = quickInput();
  const [first, inOrder, reversed] = [given, ascending(given), ascending(given).reverse()].map((a) => trace('quick', a));
  assert.deepEqual([first.comparisons, inOrder.comparisons, reversed.comparisons], [17, 28, 28], "the lesson's numbers");
  const { tab, frame, seen } = await atRun();
  try {
    // The two buttons sit in More controls, under a label that says they keep the numbers.
    const group = more(frame).getByRole('group', { name: 'Same numbers' });
    assert.deepEqual(await group.getByRole('button').allTextContents(), ['In order', 'Reversed']);

    // The first order, watched to the end: 17 comparisons. Nothing to compare it with yet, so no comparisons line.
    await playToEnd(frame, first.steps.length);
    assert.match(await count(frame), /· 17 comparisons ·/);
    assert.ok(await runs(frame).isHidden(), 'no line with one order');

    // In order: the same numbers sorted, from the start. The run comes into view with Next move focused, and the line
    // shows the first order's count to beat.
    await group.getByRole('button', { name: 'In order' }).click();
    assert.deepEqual(await shownBars(frame), inOrder.input);
    assert.match(await count(frame), new RegExp(`^Move 0 of ${inOrder.steps.length} · 0 comparisons`));
    assert.equal(await focusedText(frame), 'Next move');
    assert.equal((await runs(frame).textContent()).trim(), '17 comparisons when shuffled');
    // To the end: 28 comparisons, shown beside the 17.
    await playToEnd(frame, inOrder.steps.length);
    assert.match(await count(frame), /· 28 comparisons · 0 writes/);
    assert.match(await note(frame), /Sorted, in 28 comparisons and 0 writes\.$/);
    assert.equal((await runs(frame).textContent()).trim(), '17 comparisons when shuffled · 28 in order');
    assert.deepEqual(await runs(frame).locator('b').allTextContents(), ['17', '28'], 'the numbers stand out');
    await until(() => seen.context, (c) => c.some((t) => t.includes('"watched":"in order","comparisons":{"shuffled":17,"in order":28}')), 'the comparison, for the tutor');
    await shoot(tab, frame, 'walk-content');

    // Reversed: largest first, from the start; its count joins the line at its end.
    await group.getByRole('button', { name: 'Reversed' }).click();
    assert.deepEqual(await shownBars(frame), reversed.input);
    assert.equal((await runs(frame).textContent()).trim(), '17 comparisons when shuffled · 28 in order');
    await playToEnd(frame, reversed.steps.length);
    assert.equal((await runs(frame).textContent()).trim(), '17 comparisons when shuffled · 28 in order · 28 reversed');
    // Start again keeps the numbers and the line.
    await more(frame).getByRole('button', { name: 'Start again' }).click();
    assert.deepEqual(await shownBars(frame), reversed.input);
    assert.ok(await runs(frame).isVisible());

    // New numbers start a new count: no line until they too are put in another order.
    await more(frame).getByRole('button', { name: 'New array' }).click();
    const fresh = await shownBars(frame);
    assert.ok(await runs(frame).isHidden(), 'new numbers, nothing to compare yet');
    await group.getByRole('button', { name: 'Reversed' }).click();
    assert.deepEqual(await shownBars(frame), ascending(fresh).reverse());
    // (A new array drawn already largest first, one in thousands, has no other order to show yet.)
    const named = fresh.join() === ascending(fresh).join() ? 'in order' : fresh.join() === ascending(fresh).reverse().join() ? 'reversed' : 'shuffled';
    if (named !== 'reversed') assert.equal((await runs(frame).textContent()).trim(), `${trace('quick', fresh).comparisons} comparisons when ${named}`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// With More controls open the run is about 710px tall, from the bars down to Next move: a frame of 760px holds all of it,
// and one of 540px what is under the bars.
test('in a frame the chat caps, In order brings the run into view down to Next move, and its end keeps the comparisons in view', { timeout: 90000 }, async () => {
  const given = quickInput();
  const inOrder = trace('quick', ascending(given));
  const under = [['.algo-note', 'the note'], ['.algo-controls', 'the count and Back'], ['.acts [data-primary]', 'Next move']];
  for (const [cap, whole] of [[760, true], [540, false]]) {
    const parts = whole ? [['.bars', 'the bars'], ...under] : under;
    const { tab, frame, seen } = await atRun({ hostContext: { displayMode: 'inline', availableDisplayModes: ['inline'], containerDimensions: { maxHeight: cap } } });
    try {
      await until(() => frame.evaluate(() => innerHeight), (h) => h === cap, `the frame to be capped at ${cap}px`);
      const allInView = async (when, more = []) => {
        for (const [sel, what] of [...parts, ...more]) await until(() => inSight(card(frame).locator(sel)), Boolean, `${what} in view ${when}, at ${cap}px`);
      };
      const line = ['.algo-runs', 'the comparisons line'];
      // With the whole run in view, In order leaves the view where it is. (Pressed from the page, so the test's own click
      // does not scroll to the button first.)
      await card(frame).locator('.acts [data-primary]').evaluate((e) => scrollBy(0, e.getBoundingClientRect().bottom - (innerHeight - 40)));
      await allInView('at first');
      const before = await frame.evaluate(() => scrollY);
      await more(frame).getByRole('button', { name: 'In order' }).evaluate((b) => b.click());
      await allInView('after In order', [line]);
      if (whole) assert.equal(await frame.evaluate(() => scrollY), before, 'no scroll');
      // More controls as near the top of the frame's view as the page goes: the bars are cut there, or out of sight.
      await more(frame).evaluate((e) => e.scrollIntoView({ block: 'start' }));
      assert.equal(await inSight(card(frame).locator('.bars')), false, 'the run is out of view from More controls');
      await more(frame).getByRole('button', { name: 'In order' }).click();
      await allInView('after In order again', [line]);
      // Step to the end with Next move from the keyboard, which keeps the focus until the run ends: the comparisons stay
      // in view, and the keyboard goes on to them.
      assert.equal(await focusedText(frame), 'Next move');
      for (let k = 0; k < inOrder.steps.length; k++) await tab.keyboard.press('Enter');
      assert.match(await count(frame), new RegExp(`^Move ${inOrder.steps.length} of ${inOrder.steps.length} `));
      assert.equal((await runs(frame).textContent()).trim(), '17 comparisons when shuffled · 28 in order');
      assert.ok(await inSight(runs(frame)), 'the comparisons in view at the end');
      assert.equal(await frame.evaluate(() => document.activeElement?.classList.contains('algo-runs')), true, 'focus on the line that says how it went');
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('the buttons work for any sorting algorithm: insertion sort on the numbers in order makes 7 comparisons, against 19', { timeout: 90000 }, async () => {
  const lesson = structuredClone(lessonOf('quicksort'));
  lesson.blocks.find((b) => b.type === 'algorithm').algorithm = 'insertion';
  const given = quickInput();
  const [first, inOrder] = [given, ascending(given)].map((a) => trace('insertion', a));
  assert.deepEqual([first.comparisons, inOrder.comparisons], [19, 7]);
  const { tab, frame, seen } = await atRun({ lesson });
  try {
    await more(frame).getByRole('button', { name: 'In order' }).click();
    await playToEnd(frame, inOrder.steps.length);
    assert.equal((await runs(frame).textContent()).trim(), '19 comparisons when shuffled · 7 in order');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// ---- A reason with the answer to an order or label question ---------------------------------------------------------

test('a balisong order question missed, then shown, says why; so does a label question once its answer is shown', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await show('balisong-y2k');
  try {
    const quiz = lessonOf('balisong-y2k').blocks.find((b) => b.type === 'quiz');
    const [choice, order, labels] = ['choice', 'order', 'label'].map((kind) => quiz.questions.find((q) => q.kind === kind));
    assert.ok(order.because && labels.because, 'the example gives both a reason');
    const band = () => now(frame).locator('.band');
    await now(frame).getByRole('button', { name: 'Test me first' }).click();
    assert.equal(await at(frame), `step-${quiz.id}`);
    await now(frame).locator('.opt').nth(choice.answer).click();
    await checkAs(frame, 'Sure');
    await press(frame); // Next question

    // One item moved from where it was dealt is not the right order yet: a miss, with no give-away.
    assert.ok(await now(frame).locator('.order-list').isVisible());
    await now(frame).locator('.order-list .moves > :enabled').first().click();
    await checkAs(frame, 'Think so');
    assert.match(await band().textContent(), /^Not quite/);
    assert.ok(!(await band().textContent()).includes(order.because), 'no reason before the answer');
    // Show answer, after a hint where more than two are out of place: the order, then why.
    const hint = now(frame).getByRole('button', { name: 'Need a hint?' });
    if (await hint.count()) await hint.click();
    await now(frame).getByRole('button', { name: 'Show answer' }).click();
    assert.deepEqual(await band().locator('.comment').last().locator(':scope > p').allTextContents(), ['The answer', order.items.join(' → '), `Why? ${order.because}`]);
    await shoot(tab, frame, 'walk-content-why');
    await press(frame); // Next question

    // The label question, missed twice, which is not the end of it; then the names, and why.
    const pickFirst = async () => {
      for (const select of await now(frame).locator('.label-picks select:enabled').all()) await select.selectOption({ index: 1 });
    };
    await pickFirst();
    await checkAs(frame, 'Think so');
    assert.match(await band().textContent(), /^Not quite/);
    assert.ok(!(await band().textContent()).includes(labels.because), 'no reason before the answer');
    await press(frame); // Try again
    await pickFirst();
    await press(frame);
    assert.deepEqual(await band().locator('.band-h').allTextContents(), ['Not quite']);
    assert.ok(!(await band().textContent()).includes(labels.because), 'nor after a second miss');
    for (const more of ['Need a hint?', 'Show answer']) await now(frame).getByRole('button', { name: more }).click();
    assert.deepEqual(await band().locator('.band-h').allTextContents(), ['Not quite', 'The answer']);
    assert.equal(await band().locator('.comment').last().locator(':scope > p').last().textContent(), `Why? ${labels.because}`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// ---- What to notice in a diagram -----------------------------------------------------------------------------------

test('a Python diagram step says what to notice, under the drawing, in body text', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await show('python');
  try {
    const blocks = lessonOf('python').blocks;
    const drawings = blocks.filter((b) => b.type === 'diagram');
    assert.equal(drawings.length, 2);
    await press(frame); // Start: the step bar appears
    for (const b of drawings) {
      await frame.locator('.chip').nth(blocks.indexOf(b) + 1).click();
      assert.equal(await at(frame), `step-${b.id}`);
      const caption = now(frame).locator('figure.figure figcaption');
      assert.equal(await caption.textContent(), b.text.replace(/`/g, ''), `${b.id}: its text, with code shown as code`);
      assert.ok((await caption.locator('code').count()) > 0, 'code in backticks is shown as code');
      const [svg, words] = await Promise.all([now(frame).locator('figure.figure svg').boundingBox(), caption.boundingBox()]);
      assert.ok(words.y >= svg.y + svg.height - 1, `${b.id}: the text is under the drawing`);
      const sizes = await caption.evaluate((e) => [parseFloat(getComputedStyle(e).fontSize), parseFloat(getComputedStyle(e.closest('.cell')).fontSize)]);
      assert.equal(sizes[0], sizes[1], `${b.id}: at the size of the lesson's text`);
      // It cites the research it comes from.
      assert.match(await now(frame).locator('.cites').textContent(), /^Sources? \d+(, \d+)*$/);
      if (b === drawings[0]) await shoot(tab, frame, 'walk-content-diagram');
    }
    assert.deepEqual(seen.errors.filter((e) => !/jsdelivr|pyodide|Failed to load resource/i.test(e)), []);
  } finally {
    await tab.close();
  }
});

// ---- Try it on the balisong steps -----------------------------------------------------------------------------------

test('the balisong steps card ends with Try it: the whole move 10 times, what counts, and a target of 8', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await show('balisong-y2k');
  try {
    const how = lessonOf('balisong-y2k').blocks.find((b) => b.type === 'steps');
    assert.deepEqual(how.tries, { count: 10, target: 8, what: how.tries.what });
    while ((await at(frame)) !== `step-${how.id}`) await press(frame);
    for (let i = 0; i < how.items.length - 1; i++) await press(frame); // Next, to the last step
    assert.equal(await label(frame), 'Try it');
    await press(frame);
    const box = now(frame).locator('.try-it');
    assert.ok(await box.isVisible());
    assert.deepEqual(await box.locator('p').allTextContents(), ['Do it 10 times, start to finish.', `It worked if ${how.tries.what}`, 'Your target is 8 of 10.']);
    await box.getByLabel('How many worked?').fill('8');
    await press(frame);
    assert.match(await now(frame).locator('.band').textContent(), /^8 of 10 worked/);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});
