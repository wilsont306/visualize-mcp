// npm run test:host (with the other page-tests/host*.js files)
//
// The algorithm step, watch first and then try: the bars, what each move does as their caption, and their key, with Next
// move as the card's main button, Play beside it, and Back by the count; the pivot and i in view and in the caption; the
// pseudocode line in play marked in every style; More controls and the facts folded away; practice once the run ends
// (or on "Try one yourself"), with one Try again before the answer, and its result in the step's mark, its line and the
// recap.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, openHost, until, now, primary, label, press, opened, shoot, at, went, said, steady, onward, back, recapOf } from './harness.js';
import { trace } from '../src/engines/algorithms.js';

useHost();

// The array the lesson gives its algorithm block.
const lessonInput = () => results.quicksort.args.lesson.blocks.find((b) => b.type === 'algorithm').input;

// The quicksort lesson, open at its algorithm step.
async function atRun(hostContext) {
  const opened_ = await openHost({ openLinks: {}, message: { text: {} }, updateModelContext: { text: {} } }, hostContext);
  const { frame, bridge } = opened_;
  const { args, result } = results.quicksort;
  await bridge.sendToolInput({ arguments: args });
  await bridge.sendToolResult(result);
  await opened(frame);
  await press(frame); // Start
  await press(frame); // past the idea, to Watch it run
  assert.equal(await at(frame), 'step-run');
  return opened_;
}
const card = (frame) => now(frame);
const runTitle = () => results.quicksort.result.structuredContent.lesson.blocks.find((b) => b.type === 'algorithm').title;
const next = (frame) => card(frame).getByRole('button', { name: 'Next move' });
const note = async (frame) => (await card(frame).locator('.algo-note').textContent()).trim();
const count = async (frame) => (await card(frame).locator('.algo-controls .count').textContent()).trim();
// What the bars show: each bar's value, role and tag, and the pointers under them.
const bars = (frame) =>
  card(frame).evaluate((c) =>
    [...c.querySelectorAll('.bars .slot')].map((s) => ({
      v: Number(s.querySelector('.v').textContent),
      cls: s.querySelector('.bar').className,
      tag: s.querySelector('.tag')?.textContent ?? null,
      ptr: [...s.querySelectorAll('.ptr')].map((p) => p.textContent).join(''),
    })),
  );
// Which pseudocode lines have a rule down their side in the text's colour, and how bold the first of them is.
const inPlay = (frame) =>
  card(frame).locator('.pseudo').evaluate((list) => {
    const ruled = [...list.children].filter((li) => {
      const s = getComputedStyle(li);
      return s.borderLeftWidth === '3px' && s.borderLeftStyle === 'solid' && s.borderLeftColor === getComputedStyle(document.body).color;
    });
    return { lines: ruled.map((li) => [...list.children].indexOf(li)), weight: ruled[0] && Number(getComputedStyle(ruled[0].querySelector('code')).fontWeight) };
  });
const practiceArray = async (frame) => (await card(frame).locator('.algo-practice .q').textContent()).match(/\[([\d, ]+)\]/)[1].split(', ').map(Number);

test('watch first: the bars, their caption and key, with Next move as the main button; the pivot and i stay in view and in the caption', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await atRun();
  try {
    const run = trace('quick', lessonInput());
    const c = card(frame);

    // The card reads bars, what the move does, the key, how far it is with Back, and the pseudocode, then its buttons.
    const box = async (sel) => (await c.locator(sel).first().boundingBox()) ?? assert.fail(`${sel} is not shown`);
    const order = [await box('.bars'), await box('.algo-note'), await box('.algo-key'), await box('.algo-controls'), await box('.pseudo'), await box('.algo-folds'), await box('.acts')];
    for (let k = 1; k < order.length; k++) assert.ok(order[k].y >= order[k - 1].y + order[k - 1].height - 1, `part ${k} comes after part ${k - 1}`);
    assert.ok(order[1].y - (order[0].y + order[0].height) < 60, 'what the move does sits just under the bars');
    assert.ok(order[3].y - (order[0].y + order[0].height) < 200, 'the count and Back sit just under the bars');
    assert.deepEqual(await c.locator('.algo-controls button').allTextContents(), ['Back']);
    assert.ok(await c.getByRole('button', { name: 'Back' }).isDisabled(), 'nothing to go back to yet');
    assert.match(await count(frame), new RegExp(`^Move 0 of ${run.steps.length}\\b`));
    assert.match(await note(frame), /Next move/);
    assert.equal(await c.locator('.algo-practice').isVisible(), false, 'no test before watching');
    assert.equal(await label(frame), 'Next move');
    assert.deepEqual(await c.locator('.acts .sec button').allTextContents(), ['Play']);
    assert.ok(await c.locator('.algo-folds').getByRole('button', { name: 'Try one yourself' }).isVisible(), 'the practice is one press away');

    // The key names what the colours and the marks mean.
    const key = await c.locator('.algo-key').textContent();
    for (const word of ['pivot', 'checked against the pivot', 'swapped', 'in place', 'where the next smaller number goes']) assert.ok(key.includes(word), `the key names "${word}": ${key}`);
    assert.equal(await c.locator('.algo-key .ptr').textContent(), 'i');

    // The facts and the extra controls are folded away.
    const facts = c.locator('details.algo-facts');
    assert.equal(await facts.getAttribute('open'), null, 'the facts start closed');
    assert.match(await facts.textContent(), /O\(n log n\).*O\(n²\)/s);
    assert.equal(await c.locator('.meta').count(), 0, 'no facts line above the bars');
    const more = c.locator('details.algo-more');
    assert.equal((await more.locator('summary').textContent()).trim(), 'More controls');
    assert.equal(await more.getAttribute('open'), null);
    // It holds the controls the run needs less often, out of view until opened.
    for (const name of ['Start again', 'New array']) assert.equal(await more.getByRole('button', { name, includeHidden: true }).count(), 1, name);
    const speeds = more.getByRole('radiogroup', { name: 'Speed', includeHidden: true }).getByRole('radio', { includeHidden: true });
    assert.deepEqual(await speeds.evaluateAll((all) => all.map((r) => [r.parentElement.textContent, r.checked])), [['Slow', false], ['Normal', true], ['Fast', false]]);
    assert.equal(await more.getByRole('checkbox', { name: 'Predict where each pivot lands', includeHidden: true }).count(), 1);
    assert.equal(await more.getByRole('button', { name: 'Start again', includeHidden: true }).isVisible(), false, 'folded until opened');

    // Step through the first partition: the pivot is tagged on every move of it, and i is drawn and named.
    const first = run.steps.findIndex((s) => s.op === 'done');
    for (let k = 0; k <= first; k++) {
      await next(frame).click();
      const s = run.steps[k];
      assert.match(await count(frame), new RegExp(`^Move ${k + 1} of ${run.steps.length}\\b`));
      assert.equal(await note(frame), s.note);
      const shown = await bars(frame);
      assert.deepEqual(shown.map((x) => x.v), s.array);
      if (s.op === 'range') continue;
      const tagged = shown.filter((x) => x.tag);
      assert.equal(tagged.length, 1, `one tag on move ${k + 1}`);
      assert.deepEqual([tagged[0].tag, tagged[0].v], ['pivot', 14], `the pivot is tagged on move ${k + 1}: ${s.note}`);
      assert.equal(shown.findIndex((x) => x.ptr === 'i'), s.ptr.i, `i is drawn under position ${s.ptr.i} on move ${k + 1}`);
      if (s.op !== 'done') assert.match(await note(frame), new RegExp(`i = ${s.ptr.i}|i moves to ${s.ptr.i}`), 'the note names i');
      if (s.op === 'compare') {
        const compared = shown.flatMap((x, i) => (x.cls.includes('compare') ? [i] : []));
        assert.deepEqual(compared, [s.i], 'only the number checked against the pivot is in the compare colour');
      }
      // The line in play is marked with a rule and bold type, not only with a colour, and no other line is.
      const lit = await inPlay(frame);
      assert.deepEqual(lit.lines, [s.line]);
      assert.ok(lit.weight >= 600, `bold: ${lit.weight}`);
      if (k === 5) await shoot(tab, frame, 'algorithm');
    }
    // The compare note in plain words.
    const at48 = run.steps.findIndex((s) => s.op === 'compare' && s.array[s.i] === 48);
    assert.match(run.steps[at48].note, /^Is 48 smaller than the pivot 14\? No, it stays/);

    // Back goes one move back; the pivot keeps its tag.
    await card(frame).getByRole('button', { name: 'Back' }).click();
    assert.equal(await note(frame), run.steps[first - 1].note);
    assert.ok(!(await card(frame).getByRole('button', { name: 'Back' }).isDisabled()));

    // Play runs on to the end, where practice opens by itself.
    await more.locator('summary').click();
    await more.getByRole('radio', { name: 'Fast' }).click();
    await card(frame).getByRole('button', { name: 'Play' }).click();
    assert.deepEqual(await card(frame).locator('.acts .sec button').allTextContents(), ['Pause']);
    await until(() => count(frame), (t) => t.startsWith(`Move ${run.steps.length} of ${run.steps.length}`), 'the run to reach its end');
    assert.match(await note(frame), new RegExp(`Sorted, in ${run.comparisons} comparisons and ${run.writes} writes\\.$`));
    assert.ok(await card(frame).locator('.algo-practice').isVisible(), 'practice opens once the run reaches its end');
    assert.equal(await label(frame), 'Check', 'the practice has the main button once there is no move left');
    assert.equal(await next(frame).count(), 0);
    // Focus goes on from the run's buttons to the practice, whose question comes into view under the run's last note.
    assert.equal(await frame.evaluate(() => document.activeElement.textContent), 'Try one yourself');
    for (const sel of ['.algo-note', '.algo-practice .q']) {
      const r = await card(frame).locator(sel).boundingBox();
      assert.ok(r.y >= 0 && r.y + r.height <= tab.viewportSize().height, `${sel} is in view at the end: ${Math.round(r.y)} to ${Math.round(r.y + r.height)}`);
    }

    // Skip moves on; the step says the practice was skipped, in amber.
    assert.deepEqual(await card(frame).locator('.acts .sec button').allTextContents(), ['Skip']);
    await card(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.equal(await at(frame), 'step-check'); // the quiz comes next
    assert.match(await went(frame, 'step-run'), /watched to the end · practice skipped/);
    assert.equal(await frame.locator('.chip').nth(2).getAttribute('aria-label'), `Step 2, ${runTitle()}, skipped`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('try one yourself: a first miss gets Try again before the answer shows, the result is the step\'s, and a miss comes back as a new list', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await atRun();
  try {
    // Practice opens on demand, before the run ends, with the first partition of a fresh array to trace.
    await card(frame).getByRole('button', { name: 'Try one yourself' }).click();
    const practice = card(frame).locator('.algo-practice');
    assert.ok(await practice.isVisible());
    assert.match(await practice.locator('.q').textContent(), /^Partition \[[\d, ]+\] once, with the last number, \d+, as the pivot\. What is the array after it\?$/);
    const problem = await practiceArray(frame);
    const answer = trace('quick', problem).rounds[0];
    assert.equal(await label(frame), 'Check');
    assert.equal(await primary(frame).getAttribute('aria-disabled'), 'true', 'nothing to check yet');
    const field = practice.getByLabel('Your answer');
    await field.fill('1, 2, 3');
    assert.equal(await card(frame).locator('.why-off').textContent(), 'Type 6 numbers', 'the shape is checked before marking');

    // A first miss: Not quite, without the answer, and Try again.
    const wrong = [...answer].reverse();
    await field.fill(wrong.join(', '));
    await press(frame);
    const band = card(frame).locator('.band');
    assert.match(await band.textContent(), /^Not quite.* This problem comes back at the end\.$/, 'what is right about it, and that it is asked again');
    assert.ok(!(await band.textContent()).includes(answer.join(', ')), 'the answer is not shown after one miss');
    assert.equal(await label(frame), 'Try again');
    assert.equal(await practice.locator('.typed.wrong .disc.wrong').count(), 1, 'its mark is at the end of the answer box');
    assert.deepEqual(await card(frame).locator('.acts .sec button').allTextContents(), ['Need a hint?']);
    await card(frame).getByRole('button', { name: 'Need a hint?' }).click();
    assert.match(await band.textContent(), /^Not quite.*Hint.*smaller than \d+ swaps to position i/s, 'the hint comes under what was said');
    await press(frame); // Try again
    assert.equal(await label(frame), 'Check');
    assert.equal(await field.evaluate((f) => f.readOnly), false, 'the answer can be changed');
    assert.deepEqual(await band.locator('.band-h').allTextContents(), ['Hint'], 'the hint stays for this try, and what was said of the last one goes');
    assert.equal(await practice.locator('.typed.wrong, .typed .disc').count(), 0, 'with its mark');
    assert.equal(await field.evaluate((f) => f.value.slice(f.selectionStart, f.selectionEnd)), wrong.join(', '), 'the answer is selected, to type over');
    assert.equal(await card(frame).locator('.why-off').textContent(), 'Change your answer first', 'the same answer again does not spend the try');
    // A second miss shows the answer, with why and a way to watch it on this array.
    await field.fill([...answer.slice(1), answer[0]].join(', '));
    await press(frame);
    assert.deepEqual(await band.locator('.band-h').allTextContents(), ['Not quite', 'The answer'], 'the answer is a comment of its own, as a question gives it');
    const given = band.locator('.comment').last().locator(':scope > p');
    assert.deepEqual((await given.allTextContents()).slice(0, 2), ['The answer', answer.join(', ')]);
    assert.match(await given.nth(2).textContent(), /^Why\? .*lands at position \d/);
    assert.equal(await label(frame), 'Continue');
    assert.deepEqual(await card(frame).locator('.acts .sec button').allTextContents(), ['New problem']);
    await until(() => seen.context, (c) => c.some((t) => /"type":"algorithm practice"/.test(t) && /"right":false/.test(t)), 'the miss in the context');

    await shoot(tab, frame, 'algorithm-practice');

    // Watch it on this array: the bars take the practice array, ready to step through. The practice and what its check
    // said wait until that run ends, and then the step goes on from them.
    await band.getByRole('button', { name: 'Watch it on this array' }).click();
    assert.deepEqual((await bars(frame)).map((x) => x.v), problem);
    assert.match(await count(frame), /^Move 0 of /);
    assert.equal(await label(frame), 'Next move');
    assert.equal(await frame.evaluate(() => document.activeElement.textContent), 'Next move');
    assert.deepEqual([await practice.isVisible(), await band.isVisible()], [false, false]);
    for (let left = trace('quick', problem).steps.length; left; left--) await press(frame);
    assert.equal(await label(frame), 'Continue');
    assert.equal(await given.nth(1).textContent(), answer.join(', '));
    assert.deepEqual([await practice.isVisible(), await band.isVisible()], [true, true]);

    // The first answer is what the step records: a miss marks it "not quite", and it comes back in the review.
    await press(frame);
    assert.equal(await at(frame), 'step-check'); // the quiz comes next
    assert.match(await said(frame), /^Step 3 of 5 · 1 to review, /);
    assert.match(await went(frame, 'step-run'), /not quite in practice · 1 back in Review/);
    assert.equal(await frame.locator('.chip').nth(2).getAttribute('aria-label'), `Step 2, ${runTitle()}, not quite`);
    await frame.locator('.chip').last().click();
    assert.equal((await recapOf(frame)).tally, '1 not quite 3 not tried');

    // In the review: the same kind of problem on a new list, marked against its own answer.
    assert.equal(await label(frame), 'Review the 1');
    await press(frame);
    assert.equal(await at(frame), 'step-run-0-review');
    assert.equal(await card(frame).locator('.was').textContent(), `You said “${wrong.join(', ')}”. Try it on a new case.`);
    const again = (await card(frame).locator('.q').textContent()).match(/\[([\d, ]+)\]/)[1].split(', ').map(Number);
    assert.notDeepEqual(again, problem, 'a new list');
    await card(frame).getByLabel('Your answer').fill(trace('quick', again).rounds[0].join(', '));
    await press(frame);
    assert.match(await card(frame).locator('.band').textContent(), /^Correct/);
    await press(frame);
    assert.equal(await at(frame), 'step-recap');
    assert.equal((await recapOf(frame)).tally, '1 answered right in the review 3 not tried');
    assert.match(await went(frame, 'step-run'), /not quite in practice · 1 right in review/);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// The question, its answer box, the band and Check read together, as any question in the page does: each key in the
// box answers right under it and in view, inline at 760px and on a 390px phone with its keyboard up. More controls is
// open, as after a change of speed, so its controls come before the answer box.
for (const [width, view] of [[760, { width: 800, height: 600 }], [390, { width: 420, height: 450 }]]) {
  test(`practice answers right under its box at ${width}px wide in a ${view.width}x${view.height} view`, { timeout: 60000 }, async () => {
    const { tab, frame } = await atRun();
    try {
      await tab.evaluate((w) => (document.getElementById('f').style.width = `${w}px`), width);
      await tab.setViewportSize(view);
      await card(frame).locator('details.algo-more summary').click();
      await card(frame).getByRole('button', { name: 'Try one yourself' }).click();
      const field = card(frame).locator('.algo-practice').getByLabel('Your answer');
      const answer = trace('quick', await practiceArray(frame)).rounds[0];
      // A part of the cell wholly in view, in the host and in the frame, and (unless it comes after the band) less
      // than 150px under the answer box.
      // Measured once the page has stopped moving: the chat grows the frame after the page asks, and the page scrolls
      // again then, in the frame and in the host. The answer box and the part are read in one call, from one layout;
      // the frame's place in the host is read in the host, so the reading counts once two in a row agree.
      const near = async (sel, what, { after = false } = {}) => {
        const read = async () => {
          await steady(frame);
          const inside = await field.evaluate((box, s) => {
            const part = box.closest('.step').querySelector(s);
            const ends = (e) => [e.getBoundingClientRect().top, e.getBoundingClientRect().bottom].map(Math.round);
            return { fits: innerHeight >= document.documentElement.scrollHeight, box: ends(box), part: part?.getClientRects().length ? ends(part) : null };
          }, sel);
          const f = await tab.locator('#f').boundingBox();
          return { ...inside, frame: [f.y, f.y + f.height].map(Math.round) };
        };
        let last = null;
        const { now: p } = await until(
          async () => {
            const was = last;
            last = await read();
            return { was, now: last };
          },
          ({ was, now: n }) => n.fits && JSON.stringify(was) === JSON.stringify(n),
          `the page to stop moving, to read ${what}`,
        );
        assert.ok(p.part, `${what} is shown`);
        const gap = p.part[0] - p.box[1];
        assert.ok(gap >= 0 && (after || gap < 150), `${what} sits right under the answer box, not ${gap}px below it`);
        const top = Math.max(0, p.frame[0]);
        const bottom = Math.min(view.height, p.frame[1]);
        const [from, to] = [p.frame[0] + p.part[0], p.frame[0] + p.part[1]];
        assert.ok(from >= top && to <= bottom, `${what} is in view: ${from} to ${to}, in ${top} to ${bottom}`);
      };

      // Enter with too few numbers: what to type shows by the box, which keeps the focus.
      const focused = () => field.evaluate((f) => document.activeElement === f);
      await field.pressSequentially('1, 2');
      await field.press('Enter');
      assert.equal(await card(frame).locator('.why-off').textContent(), 'Type 6 numbers');
      await near('.why-off', 'what to type');
      assert.ok(await focused(), 'Enter leaves the focus in the answer box');
      await primary(frame).click({ force: true }); // Check, while it is off
      assert.ok(await focused(), 'Check while it is off goes back to the answer box, not to a control of the run');

      // A miss: Not quite and Try again, under the box.
      await field.fill([...answer].reverse().join(', '));
      await field.press('Enter');
      assert.match(await card(frame).locator('.band').textContent(), /^Not quite/);
      assert.equal(await label(frame), 'Try again');
      await near('.band', 'the band');
      await near('[data-primary]', 'Try again', { after: true });

      // Try again, then Enter on the same answer: why it cannot be checked shows by the box.
      await field.press('Enter');
      assert.equal(await label(frame), 'Check');
      await field.press('Enter');
      assert.equal(await card(frame).locator('.why-off').textContent(), 'Change your answer first');
      await near('.why-off', 'the reason it cannot be checked');

      // A second miss: the answer and why, under the box.
      await field.fill([...answer.slice(1), answer[0]].join(', '));
      await field.press('Enter');
      assert.deepEqual((await card(frame).locator('.comment').last().locator(':scope > p').allTextContents()).slice(0, 2), ['The answer', answer.join(', ')]);
      await near('.band', 'the answer');
      await near('[data-primary]', 'Continue', { after: true });
    } finally {
      await tab.close();
    }
  });
}

test('a right first answer marks the step right; a later problem is a new kind on a new array', { timeout: 60000 }, async () => {
  const { tab, frame } = await atRun();
  try {
    await card(frame).getByRole('button', { name: 'Try one yourself' }).click();
    const practice = card(frame).locator('.algo-practice');
    const answer = trace('quick', await practiceArray(frame)).rounds[0];
    await practice.getByLabel('Your answer').fill(answer.join(' '));
    await press(frame);
    assert.match(await card(frame).locator('.band').textContent(), /^Correct.*lands at position \d/s);
    await onward(frame); // the list of steps says how a step went once you are on another
    assert.match(await went(frame, 'step-run'), /right first time in practice/);
    await back(frame);

    // New problem: where the pivot lands, on a fresh array. A miss there gets Try again; the step keeps the first result.
    await card(frame).getByRole('button', { name: 'New problem' }).click();
    assert.match(await practice.locator('.q').textContent(), /^Partition \[[\d, ]+\] with the last number, \d+, as the pivot\. At which position \(counting from 0\) does \d+ land\?$/);
    assert.equal(await practice.getByLabel('Your answer').inputValue(), '', 'a fresh answer box');
    const second = await practiceArray(frame);
    const lands = second.filter((v) => v < second.at(-1)).length;
    await practice.getByLabel('Your answer').fill(String((lands + 1) % 6));
    await press(frame);
    assert.match(await card(frame).locator('.band').textContent(), /^Not quite/);
    assert.equal(await label(frame), 'Try again');
    await press(frame);
    await practice.getByLabel('Your answer').fill(String(lands));
    await press(frame);
    assert.match(await card(frame).locator('.band').textContent(), /^Correct/);
    await press(frame);
    assert.match(await went(frame, 'step-run'), /right first time in practice/);
    assert.equal(await at(frame), 'step-check'); // the quiz comes next
    assert.equal(await frame.locator('.chip').nth(2).getAttribute('aria-label'), `Step 2, ${runTitle()}, correct`);
  } finally {
    await tab.close();
  }
});

test('with Predict on, each partition after the first asks where its pivot lands; the pseudocode line is marked in every style', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await atRun();
  try {
    const run = trace('quick', lessonInput());
    const more = card(frame).locator('details.algo-more');
    await more.locator('summary').click();
    const predict = more.getByRole('checkbox', { name: /^Predict/ });
    await predict.press('Enter');
    assert.equal(await at(frame), 'step-run', 'Enter on Predict stays on the step');
    assert.ok(await predict.isChecked(), 'Enter switches Predict on');
    const asked = [];
    for (let k = 0; k < run.steps.length; k++) {
      await next(frame).click();
      const ask = card(frame).locator('.algo-ask');
      if (!(await ask.isVisible())) continue;
      const q = (await ask.locator('p').first().textContent()).trim();
      asked.push([k, q]);
      const x = run.asks.find((a) => a.at === k);
      assert.ok(x, `a question only where a round starts: move ${k + 1}`);
      assert.equal(q, x.q);
      assert.deepEqual(await ask.locator('button').allTextContents(), x.options.map((o) => o.text));
      await ask.getByRole('button', { name: x.options.find((o) => o.value === x.answer).text, exact: true }).click();
      assert.match(await ask.textContent(), new RegExp(`^Right\\. ${x.why.replace(/[.+?()]/g, '\\$&')}`));
    }
    assert.deepEqual(asked.map(([k]) => k), run.asks.map((x) => x.at), 'one question per partition after the first');
    assert.equal(asked.length, run.steps.filter((s) => s.op === 'pivot').length - 1);
    for (const [, q] of asked) assert.match(q, /^Where will the pivot \d+ land\?$/);
    assert.match(await count(frame), new RegExp(`predictions ${asked.length} of ${asked.length} right`));
    await until(() => seen.context, (c) => c.some((t) => /"type":"algorithm"/.test(t) && /"predicted"/.test(t)), 'a prediction in the context');

    // The line in play: a rule and bold type in every style, not only a colour.
    const styles = await frame.locator('input[name="style"]').evaluateAll((all) => all.map((o) => o.value));
    assert.deepEqual(styles, ['claude', 'paper', 'bold']);
    await card(frame).getByRole('button', { name: 'Back' }).click(); // to a move with a line of its own
    for (const style of styles) {
      for (const theme of ['light', 'dark']) {
        await frame.evaluate(([s, t]) => Object.assign(document.documentElement.dataset, { style: s, theme: t }), [style, theme]);
        const lit = await inPlay(frame);
        assert.equal(lit.lines.length, 1, `${style} ${theme}`);
        assert.ok(lit.weight >= 600, `${style} ${theme}: ${lit.weight}`);
      }
    }
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});
