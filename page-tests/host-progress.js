// node --test page-tests/host-progress.js (npm run test:host runs it with the others)
//
// Marks and the recap tell the truth. Each step's mark shows what the student did there, whatever order they went in:
// none not tried, a ✓ in a ring read or seen, amber skipped or not sure, red answered wrong, green right. The recap names
// the goal, counts what was answered and lists what needs another look, and Start over, in Settings, asks before clearing
// anything. Misses come back in the review, as a new case where the lesson gives one (`again`).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, load, openHost, until, now, primary, label, press, opened, shoot, at, client, toQuestions, onward, went, steady } from './harness.js';

useHost();

// The Python lesson too, for its code steps and flashcards. Python itself does not load in this stand-in host, and these
// tests run no code (page-tests/python.js does).
before(async () => {
  const ex = await load('python-basics');
  const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
  assert.notEqual(saved.isError, true, saved.content?.[0]?.text);
  const args = { research: saved.structuredContent.research, lesson: ex.lesson };
  const taught = await client.callTool({ name: 'teach', arguments: args });
  assert.notEqual(taught.isError, true, taught.content?.[0]?.text);
  results.python = { args, result: taught };
});

const ACTS = new Set(['quiz', 'practice', 'code', 'flashcards', 'algorithm']);
const lessonOf = (name) => results[name].result.structuredContent.lesson;
// Every question, problem, code exercise and algorithm practice in a lesson: what the recap counts them out of.
const items = (lesson) => lesson.blocks.reduce((n, b) => n + (b.type === 'quiz' ? b.questions.length : b.type === 'practice' ? b.problems.length : b.type === 'code' || b.type === 'algorithm' ? 1 : 0), 0);

// Opens a lesson in the stand-in host as teach gave it, or changed (given to the page directly, past the server's strict
// check, as a host keeping an older page would).
async function show(name, lesson = null) {
  const host = await openHost({ message: { text: {} }, updateModelContext: { text: {} } });
  // Python's files are on a CDN this host does not reach: refused at once, so nothing waits for them.
  await host.tab.route(/cdn\.jsdelivr\.net/, (route) => route.abort());
  const { args, result } = results[name];
  await host.bridge.sendToolInput({ arguments: lesson ? { ...args, lesson } : args });
  await host.bridge.sendToolResult(lesson ? { ...result, structuredContent: { ...result.structuredContent, lesson } } : result);
  await opened(host.frame);
  return host;
}
// The steps down the side: each one's mark (right, wrong, unsure, done, or none), what it says to a screen reader, and
// whether it is the one they are on.
const bar = (frame) => frame.evaluate(() => [...document.querySelectorAll('#chips .chip')].map((c) => ({ mark: c.querySelector('.disc')?.classList[1] ?? 'none', said: c.getAttribute('aria-label'), here: c.getAttribute('aria-current') === 'step' })));
const chip = (frame, k) => frame.locator('#chips .chip').nth(k);
const reviewIds = (frame) => frame.evaluate(() => [...document.querySelectorAll('#steps > .step')].map((s) => s.id).filter((id) => id.endsWith('-review')));
// Errors on the page, apart from Python failing to load here.
const errors = (seen) => seen.errors.filter((e) => !/jsdelivr|pyodide|Failed to load resource|dynamically imported module/i.test(e));

test('walking on by the steps down the side and answering nothing leaves every check with no mark, not tried, and the recap says so', { timeout: 90000 }, async () => {
  for (const name of ['quicksort', 'python']) {
    const { tab, frame, seen } = await show(name);
    try {
      const lesson = lessonOf(name);
      await press(frame); // Show me step 1
      for (let k = 0; k < 30 && (await at(frame)) !== 'step-recap'; k++) await onward(frame);
      assert.equal(await at(frame), 'step-recap');
      const marks = await bar(frame);
      lesson.blocks.forEach((b, k) => {
        const { mark, said } = marks[k + 1];
        if (ACTS.has(b.type)) {
          assert.equal(mark, 'none', `${name} step ${k + 1} (${b.type}) has no mark`);
          assert.match(said, /, not tried$/, `${name} step ${k + 1} says it was not tried`);
        } else {
          assert.equal(mark, 'done', `${name} step ${k + 1} (${b.type}) was seen`);
          assert.match(said, /, (read|seen|watched)$/, `${name} step ${k + 1} says it was`);
        }
      });
      // Nothing answered or skipped on purpose, so nothing comes back in the review: questions jumped past do not.
      assert.deepEqual(await reviewIds(frame), []);
      const recap = now(frame);
      assert.match(await recap.locator('.tally').textContent(), new RegExp(`Answered 0 of ${items(lesson)}`));
      // The checks are listed as not tried yet, the first ones with a way back to each.
      const checks = lesson.blocks.map((b, k) => [b, k + 1]).filter(([b]) => ACTS.has(b.type));
      assert.deepEqual(await recap.locator('.look-again h3').allTextContents(), ['Not tried yet']);
      const goes = await recap.locator('.look-again li button').allTextContents();
      assert.deepEqual(goes, checks.slice(0, goes.length).map(([, n]) => `Go to step ${n}`));
      if (checks.length > goes.length) assert.match(await recap.locator('.look-again li.more').textContent(), new RegExp(`and ${checks.length - goes.length} more`));
      // What was left can still be answered: the primary goes to the first check with a question open.
      assert.equal(await label(frame), `Answer the ${items(lesson)} you left`);
      await press(frame);
      assert.equal(await at(frame), `step-${checks.find(([b]) => b.type !== 'flashcards')[0].id}`);
      assert.deepEqual(errors(seen), []);
    } finally {
      await tab.close();
    }
  }
});

test('each mark shows what was done there: skipped amber, wrong red, right green, read a ring, untouched none; going back keeps them', { timeout: 90000 }, async () => {
  const { tab, frame, seen } = await show('python');
  try {
    const lesson = lessonOf('python');
    const n = (id) => lesson.blocks.findIndex((b) => b.id === id) + 1; // the step's number, and its chip
    const on = () => onward(frame);
    await press(frame); // 1, a note
    await on(); // 2, a diagram
    await on(); // 3, a code exercise: skipped on purpose
    assert.equal(await at(frame), 'step-predict-list');
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.equal(await at(frame), 'step-alias');
    await on(); // 5, a code exercise passed by
    await on(); // 6
    await on(); // 7
    await chip(frame, n('check')).click(); // 9, the quiz, past 8 (never opened)
    // Every question right, and sure of it.
    for (const q of lesson.blocks[n('check') - 1].questions) {
      await now(frame).locator('.opt').nth(q.answer).click();
      await now(frame).getByRole('button', { name: 'Sure', exact: true }).click();
      assert.match(await now(frame).locator('.band').textContent(), /^Correct/);
      await press(frame); // Next question, then Continue
    }
    assert.equal(await at(frame), 'step-practice');
    // The first problem wrong, then on with the arrow.
    await now(frame).locator('.answer').fill('4');
    await press(frame);
    assert.match(await now(frame).locator('.band').textContent(), /^Not quite/);
    await on(); // 11, the last code exercise, passed by
    await on(); // 12, the flashcards: skipped
    await now(frame).getByRole('button', { name: 'Skip the cards' }).click();
    // Past the last step: the exercise skipped on purpose and the missed problem come back, nothing else.
    assert.deepEqual(await reviewIds(frame), ['step-predict-list-0-review', 'step-practice-0-review']);
    const expected = { intro: 'done', indexes: 'done', 'predict-list': 'unsure', alias: 'done', 'predict-copy': 'none', strlist: 'done', loop: 'done', squares: 'none', check: 'right', practice: 'wrong', total: 'none', cards: 'unsure' };
    const marks = async () => Object.fromEntries((await bar(frame)).slice(1, lesson.blocks.length + 1).map((c, k) => [lesson.blocks[k].id, c.mark]));
    assert.deepEqual(await marks(), expected);
    // In words: never opened is "not started", opened and passed by is "not tried".
    const said = await bar(frame);
    assert.match(said[n('squares')].said, /, not started$/);
    assert.match(said[n('predict-copy')].said, /, not tried$/);
    assert.match(said[n('practice')].said, /, not quite$/);
    assert.match(said[n('check')].said, /, correct$/);
    assert.match(said[n('predict-list')].said, /, skipped$/);
    assert.match(said[n('intro')].said, /, read$/);
    // Going back keeps every mark, that of the step gone back to with them.
    await chip(frame, n('indexes')).click();
    assert.equal(await at(frame), 'step-indexes');
    assert.deepEqual((await bar(frame)).map((c, k) => (c.here ? k : null)).filter((k) => k !== null), [n('indexes')], 'they are on it');
    assert.deepEqual(await marks(), expected);
    await shoot(tab, frame, 'progress-bar');

    // A code exercise's own reset button says what it does.
    await chip(frame, n('squares')).click();
    await now(frame).locator('.code-edit').fill('for n in range(1, 6):\n    print(n)');
    const reset = now(frame).getByRole('button', { name: 'Reset code' });
    assert.ok(await reset.isVisible(), 'Reset code shows once the code is changed');
    await reset.click();
    assert.equal(await now(frame).locator('.code-edit').inputValue(), lesson.blocks[n('squares') - 1].code);
    assert.deepEqual(errors(seen), []);
  } finally {
    await tab.close();
  }
});

test('a question skipped on purpose is amber, its chip and its mark over the next one, not red', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await show('quicksort');
  try {
    await toQuestions(frame);
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click(); // the quiz's one question
    assert.equal(await at(frame), 'step-practice', 'on the test path, straight to the next check');
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click(); // the first problem
    const quiz = (await bar(frame))[3];
    assert.equal(quiz.mark, 'unsure');
    assert.match(quiz.said, /, skipped$/);
    assert.match(await now(frame).locator('.body .eyebrow').textContent(), /^Problem 2 of 2/);
    assert.deepEqual(await now(frame).locator('.body .eyebrow .marks > *').evaluateAll((marks) => marks.map((m) => m.className)), ['disc unsure track', 'disc now track'], 'the skipped problem amber, the next one in play');
    assert.equal(await went(frame, 'step-check'), '1 skipped · 1 back in Review');
    assert.deepEqual(errors(seen), []);
  } finally {
    await tab.close();
  }
});

test('the recap names the goal, counts what was answered, lists what needs another look, and asks before clearing', { timeout: 90000 }, async () => {
  const { tab, frame, seen } = await show('quicksort');
  try {
    const lesson = lessonOf('quicksort');
    const q = lesson.blocks.find((b) => b.type === 'quiz').questions[0];
    const wrong = q.answer === 0 ? 1 : 0;
    // Straight to the questions: the quiz wrong twice, the first problem right, the second passed by.
    await toQuestions(frame);
    await now(frame).locator('.opt').nth(wrong).click();
    await now(frame).getByRole('button', { name: 'Think so' }).click();
    await press(frame); // Try again
    await now(frame).locator('.opt').nth(wrong).click();
    await press(frame); // Check: the answer is shown
    await press(frame); // Continue: on the test path, straight to the next check
    await now(frame).locator('.answer').fill('15');
    await press(frame);
    assert.match(await now(frame).locator('.band').textContent(), /^Correct/);
    await onward(frame);
    assert.deepEqual(await reviewIds(frame), ['step-check-0-review']);
    await chip(frame, -1).click();
    assert.equal(await at(frame), 'step-recap');

    const recap = now(frame);
    assert.equal(await recap.locator('h2').textContent(), 'Recap');
    assert.equal(await recap.locator('.recap-goal').textContent(), `Your goal: ${lesson.goal} Can you do it now?`);
    assert.equal(await recap.locator('.recap-goal + details.explain-back summary').textContent(), 'Explain it in your own words');
    assert.match(await recap.locator('.tally').textContent(), /1 of 4\s*right first time\s*1\s*still to put right/);
    // What needs another look: the quiz, answered wrong, to try again; then what was not tried, each with a way to it:
    // the checks first (the run's practice, then the practice with a problem left), then steps 1 and 4, jumped past on
    // the test path.
    assert.deepEqual(await recap.locator('.look-again h3').allTextContents(), ['Try these again', 'Not tried yet']);
    const lists = recap.locator('.look-again ul');
    assert.deepEqual(await lists.nth(0).locator('button').allTextContents(), ['Try again']);
    assert.match(await lists.nth(0).textContent(), /Not quite/);
    assert.deepEqual(await lists.nth(1).locator('button').allTextContents(), ['Go to step 2', 'Go to step 5', 'Go to step 1']);
    assert.match(await lists.nth(1).textContent(), /1 of 2 tried · 1 right first time/);
    assert.match(await lists.nth(1).locator('li.more').textContent(), /and 1 more/);
    // The primary takes the student to what they missed. Explaining it back is there to open, not a button that stays
    // off; the key points stay folded until the student has had a go at recalling them.
    assert.equal(await label(frame), 'Review the 1 I missed');
    assert.equal(await primary(frame).getAttribute('aria-disabled'), null);
    assert.equal(await recap.locator('details.explain-back').getAttribute('open'), null);
    assert.equal(await recap.locator('details.key-points').getAttribute('open'), null);
    await shoot(tab, frame, 'progress');

    // The quiz's row opens its question again, on the review card waiting for it; the recap is one tap away again.
    await recap.getByRole('button', { name: 'Try again' }).click();
    assert.equal(await at(frame), 'step-check-0-review');
    await chip(frame, -1).click();
    // Explaining it back goes to the tutor; then the key points open.
    await recap.locator('details.explain-back summary').click();
    await recap.locator('#explain-text').fill('The pivot ends up in its final place, and each side is sorted the same way.');
    await recap.getByRole('button', { name: 'Send to tutor' }).click();
    await until(() => seen.messages, (m) => m.length === 1, 'the explanation sent');
    assert.match(seen.messages[0], /in my own words/);
    assert.equal(await recap.locator('details.key-points').getAttribute('open'), '');
    assert.ok((await recap.locator('details.key-points li').count()) > 0, 'the key points list the lesson\'s main ideas');

    // The primary goes to the question missed.
    await press(frame);
    assert.equal(await at(frame), 'step-check-0-review');
    await chip(frame, -1).click();

    // Start over, in Settings, asks first, and keeping the answers changes nothing.
    const over = frame.locator('#restart');
    await frame.locator('#settings-btn').click();
    await over.getByRole('button', { name: 'Start over' }).click();
    assert.match(await over.innerText(), /^Clear your answers and start again\?/);
    await over.getByRole('button', { name: 'Keep my answers' }).click();
    assert.ok(await over.getByRole('button', { name: 'Clear and start again' }).isHidden());
    await frame.locator('#settings-done').click();
    assert.equal(await at(frame), 'step-recap');
    assert.match(await recap.locator('.tally').textContent(), /1 of 4\s*right first time/);
    await frame.locator('#settings-btn').click();
    await over.getByRole('button', { name: 'Start over' }).click();
    await over.getByRole('button', { name: 'Clear and start again' }).click();
    await opened(frame);
    assert.equal(await at(frame), 'step-goal');
    await press(frame);
    assert.deepEqual((await bar(frame)).map((c) => c.mark), ['done', 'none', 'none', 'none', 'none', 'none', 'none'], 'every answer cleared');
    assert.deepEqual(errors(seen), []);
  } finally {
    await tab.close();
  }
});

test('a lesson with nothing to answer has no count of answers in its recap', { timeout: 60000 }, async () => {
  const lesson = structuredClone(lessonOf('quicksort'));
  lesson.blocks = lesson.blocks.filter((b) => !ACTS.has(b.type));
  const { tab, frame, seen } = await show('quicksort', lesson);
  try {
    await press(frame);
    for (let k = 0; k < 10 && (await at(frame)) !== 'step-recap'; k++) await onward(frame);
    assert.equal(await at(frame), 'step-recap');
    assert.doesNotMatch(await now(frame).locator('.tally').textContent(), /Answered/);
    assert.equal(await now(frame).locator('.look-again li').count(), 0, 'every step was seen: none needs another look');
    assert.equal(await label(frame), 'More practice');
    assert.deepEqual(errors(seen), []);
  } finally {
    await tab.close();
  }
});

test('a missed question with a new case (again) gets that case in the review; without one the same question comes back; either way it is put right in review', { timeout: 90000 }, async () => {
  const lesson = structuredClone(lessonOf('quicksort'));
  const quiz = lesson.blocks.find((b) => b.type === 'quiz');
  const q = quiz.questions[0];
  const wrong = q.answer === 0 ? 1 : 0;
  q.again = {
    q: 'Lomuto quicksort gets [9, 7, 5, 3, 1], sorted from high to low. Compared with a shuffled array of the same size, it takes…',
    options: ['far more comparisons', 'about the same', 'fewer comparisons'],
    answer: 0,
    why: [null, 'The pivot is always the smallest item, so each partition peels off only one item.', 'Sorted the other way does not help: every partition still compares every item with the pivot.'],
    because: 'The smallest item as the pivot leaves every other item on one side, so each partition removes only one item.',
  };
  const practice = lesson.blocks.find((b) => b.type === 'practice');
  practice.problems[0].again = { q: 'Lomuto quicksort sorts [1, 3, 5, 7, 9], already in order. How many comparisons with a pivot does it make?', answer: 10, solution: ['4 + 3 + 2 + 1 = 10.'] };
  // Nothing to mark it against, so the page cannot ask it: the problem itself comes back.
  practice.problems[1].again = { q: 'Name another way.' };
  const { tab, frame, seen } = await show('quicksort', lesson);
  try {
    await toQuestions(frame);
    await now(frame).locator('.opt').nth(wrong).click();
    await now(frame).getByRole('button', { name: 'Think so' }).click();
    await press(frame); // Try again
    await now(frame).locator('.opt').nth(wrong).click();
    await press(frame); // the answer is shown
    await press(frame); // Continue: on the test path, straight to the next check
    // The first problem wrong, then its worked solution; the second skipped.
    await now(frame).locator('.answer').fill('12');
    await press(frame);
    await now(frame).getByRole('button', { name: 'Need a hint?' }).click();
    await now(frame).getByRole('button', { name: 'Show solution' }).click();
    await press(frame); // Next problem
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.deepEqual(await reviewIds(frame), ['step-check-0-review', 'step-practice-0-review', 'step-practice-1-review']);

    // The quiz question's new case, with its own options.
    assert.equal(await at(frame), 'step-check-0-review');
    assert.match(await now(frame).locator('.was').textContent(), /^You answered .* before\. Try the same idea on a new case:$/);
    assert.match(await now(frame).locator('.q').textContent(), /\[9, 7, 5, 3, 1\]/);
    await now(frame).locator('.opt', { hasText: q.again.options[q.again.answer] }).click();
    await now(frame).getByRole('button', { name: 'Think so' }).click();
    assert.match(await now(frame).locator('.band').textContent(), /^Correct/);
    await press(frame);
    // The problem's new case, marked against its own answer.
    assert.match(await now(frame).locator('.q').textContent(), /\[1, 3, 5, 7, 9\]/);
    await now(frame).locator('.answer').fill('10');
    await press(frame);
    assert.match(await now(frame).locator('.band').textContent(), /^Correct/);
    await press(frame);
    // The skipped problem's new case cannot be marked, so the problem itself comes back.
    assert.equal(await now(frame).locator('.q').textContent(), practice.problems[1].q);
    await now(frame).locator('.answer').fill(practice.problems[1].accept[0]);
    await press(frame);
    assert.match(await now(frame).locator('.band').textContent(), /^Correct/);
    await press(frame);

    // A new case answered right and the same question again both count as put right in the review.
    assert.equal(await at(frame), 'step-recap');
    assert.match(await now(frame).locator('.tally').textContent(), /\D3\s*put right in the review/);
    assert.match(await went(frame, 'step-practice'), /2 put right in review/);
    // Put right in the review, the steps are amber: not wrong any more, not right first time either.
    const marks = (await bar(frame)).map((c) => c.mark);
    assert.deepEqual([marks[3], marks[5]], ['unsure', 'unsure'], 'the quiz and the practice');
    await until(() => seen.context, (c) => c.some((t) => /"variant":true/.test(t)), 'the new case in the context');
    assert.deepEqual(errors(seen), []);
  } finally {
    await tab.close();
  }
});

test('in the whole lesson view, an answer updates the marks and the recap at once, and what was missed comes back from the recap', { timeout: 90000 }, async () => {
  const { tab, frame, seen } = await show('quicksort');
  try {
    const lesson = lessonOf('quicksort');
    const q = lesson.blocks.find((b) => b.type === 'quiz').questions[0];
    const wrong = q.answer === 0 ? 1 : 0;
    await press(frame);
    await frame.locator('#settings-btn').click();
    await frame.locator('label.seg', { hasText: 'Whole lesson' }).click();
    await frame.locator('#settings-btn').click();
    await steady(frame); // in a frame as tall as the whole lesson
    const quiz = frame.locator('#step-check');
    const recap = frame.locator('#step-recap');
    assert.match(await recap.locator('.tally').textContent(), /Answered 0 of 4/);

    // A wrong answer: the student is on that step now, and the recap counts it and lists it, at once.
    await quiz.locator('.opt').nth(wrong).click();
    await quiz.getByRole('button', { name: 'Think so' }).click();
    assert.match(await quiz.locator('.band').textContent(), /^Not quite/);
    assert.equal(await chip(frame, 3).getAttribute('aria-current'), 'step');
    assert.match(await recap.locator('.tally').textContent(), /0 of 4\s*right first time\s*1\s*still to put right/);
    assert.match(await recap.locator('.look-again').textContent(), /Try these again.*Try again/s);
    // Its row in the outline says so once they are on another step.
    await chip(frame, 4).click();
    assert.equal(await went(frame, 'step-check'), '0 of 1 right first time · 1 back in Review');

    // The cell promised the question at the end: the recap's button puts it in, before the recap, and goes there.
    assert.equal(await recap.locator('[data-primary] .go-label').textContent(), 'Review the 1 I missed');
    await recap.locator('[data-primary]').click();
    const review = frame.locator('#step-check-0-review');
    assert.ok(await review.isVisible(), 'the review question shows in the whole lesson');
    assert.equal((await bar(frame))[3].mark, 'wrong', 'left for the review, the question has turned red');
    assert.equal(await frame.locator('#chips .chip[aria-current="step"]').getAttribute('aria-label'), 'Review, 1 to go over', 'they are on the review, one row for all of it');
    // The review asks the question's new case.
    await review.locator('.opt', { hasText: q.again.options[q.again.answer] }).click();
    await review.getByRole('button', { name: 'Think so' }).click();
    assert.match(await review.locator('.band').textContent(), /^Correct/);
    // Put right in the review (on its new case): the recap and the quiz's mark follow.
    assert.match(await recap.locator('.tally').textContent(), /\D1\s*put right in the review/);
    assert.equal((await bar(frame))[3].mark, 'unsure');
    assert.equal(await recap.locator('[data-primary] .go-label').textContent(), 'Answer the 3 you left', 'the two problems and the algorithm practice');
    assert.deepEqual(errors(seen), []);
  } finally {
    await tab.close();
  }
});
