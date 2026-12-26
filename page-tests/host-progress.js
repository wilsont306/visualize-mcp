// node --test page-tests/host-progress.js (npm run test:host runs it with the others)
//
// Marks and the recap tell the truth. Each step's mark shows what the student did there, whatever order they went in:
// none not tried, a ✓ in a ring read or seen, amber skipped or not sure, red answered wrong, green right. The recap names
// the goal, counts what was answered and lists what needs another look, and Start over, in Settings, asks before clearing
// anything. Misses come back in the review, as a new case where the lesson gives one (`again`).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, load, openHost, until, now, primary, label, press, opened, shoot, at, toStep, client, toQuestions, onward, went, steady, checkAs, recapOf, nextLine } from './harness.js';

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
      await press(frame); // Start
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
      const { tally, lists } = await recapOf(frame);
      assert.equal(tally, `${items(lesson)} not tried`);
      // The checks are listed as not tried yet, the first three with a way back to each.
      const checks = lesson.blocks.map((b, k) => [b, k + 1]).filter(([b]) => ACTS.has(b.type));
      const first = checks.slice(0, 3).map(([b, n]) => `${n}. ${b.title}`);
      assert.deepEqual(lists, { 'Not done yet': checks.length > 3 ? [...first, `and ${checks.length - 3} more`] : first });
      assert.deepEqual(await now(frame).locator('.look-again .btn-row').evaluateAll((rows) => rows.map((r) => r.title)), checks.slice(0, 3).map(([, n]) => `Go to step ${n}`));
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
    await toStep(frame, n('check')); // 9, the quiz, past 8 (never opened)
    // Every question right, and sure of it.
    for (const q of lesson.blocks[n('check') - 1].questions) {
      await now(frame).locator('.opt').nth(q.answer).click();
      await checkAs(frame, 'Sure');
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
    await toStep(frame, n('indexes'));
    assert.equal(await at(frame), 'step-indexes');
    assert.deepEqual((await bar(frame)).map((c, k) => (c.here ? k : null)).filter((k) => k !== null), [n('indexes')], 'they are on it');
    assert.deepEqual(await marks(), expected);
    await shoot(tab, frame, 'progress-bar');

    // A code exercise's own reset button says what it does.
    while ((await at(frame)) !== 'step-squares') await on();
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

test('the recap asks the goal back first, counts what was answered and lists what needs another look; Start over, in Settings, asks before clearing', { timeout: 90000 }, async () => {
  const { tab, frame, seen } = await show('quicksort');
  try {
    const lesson = lessonOf('quicksort');
    const q = lesson.blocks.find((b) => b.type === 'quiz').questions[0];
    const wrong = q.answer === 0 ? 1 : 0;
    // Straight to the questions: the quiz wrong twice, the first problem right, the second passed by.
    await toQuestions(frame);
    await now(frame).locator('.opt').nth(wrong).click();
    await checkAs(frame, 'Think so');
    await press(frame); // Try again
    await now(frame).locator('.opt').nth(wrong).click();
    await press(frame); // Check: the answer is shown
    await press(frame); // Continue: on the test path, straight to the next check
    await now(frame).locator('.answer').fill('15');
    await press(frame);
    assert.match(await now(frame).locator('.band').textContent(), /^Correct/);
    await onward(frame);
    assert.deepEqual(await reviewIds(frame), ['step-check-0-review']);
    await toStep(frame, -1);
    assert.equal(await at(frame), 'step-recap');

    const recap = now(frame);
    assert.equal(await recap.locator('h2').textContent(), 'Recap');
    // First, the goal to say back, with its box open.
    assert.deepEqual(await recap.locator('.body > .explain-back:first-child > :is(h3, p, textarea)').evaluateAll((parts) => parts.map((p) => p.placeholder ?? p.textContent).filter(Boolean)), [
      'Explain it in your own words',
      'Your goal: Explain why quicksort is slowest on a list that is already in order, when it splits around the last item. How would you teach it to a friend?',
      'Two or three sentences',
    ]);
    assert.ok(await recap.locator('#explain-text').isVisible());
    // Then the counts and what needs another look: the quiz, answered wrong, for another go at it; then what was not
    // tried, each a way to it: the checks first (the run's practice, then the practice with a problem left), then steps 1
    // and 4, jumped past on the test path.
    const name = (id) => `${lesson.blocks.findIndex((b) => b.id === id) + 1}. ${lesson.blocks.find((b) => b.id === id).title}`;
    const [quiz, practice] = ['quiz', 'practice'].map((type) => lesson.blocks.find((b) => b.type === type));
    assert.deepEqual(await recapOf(frame), {
      tally: '1 correct 1 not quite 2 not tried',
      lists: {
        'Go over these': [`${name(quiz.id)} | You said “${q.options[wrong]}”. | Not quite`],
        'Not done yet': [name(lesson.blocks[1].id), `${name(practice.id)} | 1 of 2 tried · 1 right first time`, name(lesson.blocks[0].id), 'and 1 more'],
      },
      main: 'Review the 1',
    });
    // The primary takes the student to what they missed. The key points stay folded until the student has had a go at
    // recalling them.
    assert.equal(await primary(frame).getAttribute('aria-disabled'), null);
    assert.equal(await recap.locator('details.key-points').getAttribute('open'), null);
    await shoot(tab, frame, 'progress');

    // The quiz's row opens its question again, on the review card waiting for it; the recap is one tap away again.
    await recap.locator('.look-again .btn-row').first().click();
    assert.equal(await at(frame), 'step-check-0-review');
    await toStep(frame, -1);
    // Explaining it back goes to Claude; then the key points open.
    await recap.locator('#explain-text').fill('The pivot ends up in its final place, and each side is sorted the same way.');
    await recap.getByRole('button', { name: 'Send to Claude' }).click();
    await until(() => seen.messages, (m) => m.length === 1, 'the explanation sent');
    assert.match(seen.messages[0], /in my own words/);
    assert.equal(await recap.locator('details.key-points').getAttribute('open'), '');
    assert.ok((await recap.locator('details.key-points li').count()) > 0, 'the key points list the lesson\'s main ideas');

    // The primary goes to the question missed.
    await press(frame);
    assert.equal(await at(frame), 'step-check-0-review');
    await toStep(frame, -1);

    // Start over, in Settings, asks first, and keeping the answers changes nothing.
    assert.equal(await recap.getByRole('button', { name: 'Start over' }).count(), 0, 'not beside what there is to do next');
    const over = frame.locator('#restart');
    await frame.locator('#settings-btn').click();
    await over.getByRole('button', { name: 'Start over' }).click();
    assert.match(await over.innerText(), /^Clear your answers and start again\?/);
    await over.getByRole('button', { name: 'Keep my answers' }).click();
    assert.ok(await over.getByRole('button', { name: 'Clear and start again' }).isHidden());
    await frame.locator('#settings-done').click();
    assert.equal(await at(frame), 'step-recap');
    assert.equal((await recapOf(frame)).tally, '1 correct 1 not quite 2 not tried');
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
    assert.deepEqual(await recapOf(frame), { tally: '', lists: {}, main: 'Practise more' }, 'no counts, and every step was seen: none needs another look');
    assert.ok(await now(frame).locator('.tally').isHidden(), 'no gap where the counts would be');
    assert.deepEqual(errors(seen), []);
  } finally {
    await tab.close();
  }
});

test('a missed question with a new case (again) gets that case in the review; without one the same question comes back; either way it is right in review', { timeout: 90000 }, async () => {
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
    await checkAs(frame, 'Think so');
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
    assert.equal(await now(frame).locator('.was').textContent(), `In “${lesson.blocks.find((b) => b.id === 'check').title}” you said “${q.options[wrong]}”. Try it on a new case.`);
    assert.match(await now(frame).locator('.q').textContent(), /\[9, 7, 5, 3, 1\]/);
    await now(frame).locator('.opt', { hasText: q.again.options[q.again.answer] }).click();
    await checkAs(frame, 'Think so');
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

    // A new case answered right and the same question again both count as answered right in the review.
    assert.equal(await at(frame), 'step-recap');
    assert.equal((await recapOf(frame)).tally, '3 answered right in the review 1 not tried');
    assert.match(await went(frame, 'step-practice'), /2 right in review/);
    // Nothing is open there any more: the steps are marked right, and their words say when.
    const marks = (await bar(frame)).map((c) => c.mark);
    assert.deepEqual([marks[3], marks[5]], ['right', 'right'], 'the quiz and the practice');
    for (const n of [3, 5]) assert.match(await chip(frame, n).getAttribute('aria-label'), /, right in review$/);
    await until(() => seen.context, (c) => c.some((t) => /"variant":true/.test(t)), 'the new case in the context');
    assert.deepEqual(errors(seen), []);
  } finally {
    await tab.close();
  }
});

test('a review card says what happened last time, on every round, and has a question’s number only where its step has several', { timeout: 90000 }, async () => {
  const lesson = structuredClone(lessonOf('quicksort'));
  const quiz = lesson.blocks.find((b) => b.type === 'quiz');
  const practice = lesson.blocks.find((b) => b.type === 'practice');
  lesson.blocks = [practice, quiz];
  for (const p of practice.problems) delete p.again;
  const [{ again, options, answer }] = quiz.questions;
  const wrong = again.options.find((_, i) => i !== again.answer);
  const { tab, frame, seen } = await show('quicksort', lesson);
  try {
    const skip = () => now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    const was = () => now(frame).locator('.was').textContent();
    const pick = async (text) => {
      await now(frame).locator('.opt', { hasText: text }).first().click();
      await checkAs(frame, 'Think so');
    };
    await press(frame);
    for (const _ of practice.problems) await skip();
    // Guessed right, so it comes back, on its new case.
    await now(frame).locator('.opt', { hasText: options[answer] }).click();
    await checkAs(frame, 'Not sure');
    await skip();
    await press(frame);
    for (const [i, p] of practice.problems.entries()) {
      assert.equal(await was(), 'You skipped this. Try it now.');
      await now(frame).locator('.answer').fill(String(p.answer ?? p.accept[0]));
      await press(frame);
      assert.equal(await nextLine(frame), i ? 'Next Review 3 of 3' : 'Next Review 2 of 3', 'which of them is next');
      await press(frame);
    }
    assert.equal(await was(), `In “${quiz.title}” you got it right, but weren’t sure. Try it on a new case.`);
    await pick(wrong);
    await press(frame); // Try again
    await now(frame).locator('.opt', { hasText: wrong }).first().click();
    await press(frame); // the answer is shown
    await press(frame);
    assert.equal(await at(frame), 'step-recap');
    assert.equal((await recapOf(frame)).tally, '1 not quite 2 answered right in the review');
    // Gone over once more, it is that same case: not a new one, nor guessed right last time.
    const once = async () => {
      await now(frame).locator('.look-again button', { hasText: quiz.title }).click();
      assert.equal(await now(frame).locator('.q').textContent(), again.q);
      return was();
    };
    assert.equal(await once(), `You said “${wrong}”. Try it again.`);
    await skip();
    assert.equal(await at(frame), 'step-recap');
    assert.equal(await once(), 'You skipped this in the review. Try it now.');
    await pick(again.options[again.answer]);
    await press(frame);
    assert.equal((await recapOf(frame)).tally, '1 correct 2 answered right in the review', 'a guess that was right both times');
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
    assert.equal((await recapOf(frame)).tally, '4 not tried');

    // A wrong answer: the student is on that step now, and the recap counts it and lists it, at once.
    await quiz.locator('.opt').nth(wrong).click();
    await checkAs(frame, 'Think so', quiz);
    assert.match(await quiz.locator('.band').textContent(), /^Not quite/);
    assert.equal(await chip(frame, 3).getAttribute('aria-current'), 'step');
    const title = lesson.blocks.find((b) => b.type === 'quiz').title;
    const missed = await recapOf(frame);
    assert.equal(missed.tally, '1 not quite 3 not tried');
    assert.deepEqual(missed.lists['Go over these'], [`3. ${title} | You said “${q.options[wrong]}”. | Not quite`]);
    // Its row in the outline says so once they are on another step.
    await toStep(frame, 4);
    assert.equal(await went(frame, 'step-check'), '0 of 1 right first time · 1 back in Review');

    // The cell promised the question at the end: the recap's button puts it in, before the recap, and goes there.
    assert.equal(missed.main, 'Review the 1');
    await recap.locator('[data-primary]').click();
    const review = frame.locator('#step-check-0-review');
    assert.ok(await review.isVisible(), 'the review question shows in the whole lesson');
    assert.equal((await bar(frame))[3].mark, 'wrong', 'left for the review, the question has turned red');
    assert.equal(await frame.locator('#chips .chip[aria-current="step"]').getAttribute('aria-label'), 'Review, 1 to go over', 'they are on the review, one row for all of it');
    // The review asks the question's new case.
    await review.locator('.opt', { hasText: q.again.options[q.again.answer] }).click();
    await checkAs(frame, 'Think so', review);
    assert.match(await review.locator('.band').textContent(), /^Correct/);
    // Right in the review (on its new case): the recap and the quiz's mark follow.
    const after = await recapOf(frame);
    assert.equal(after.tally, '1 answered right in the review 3 not tried');
    assert.equal((await bar(frame))[3].mark, 'right');
    assert.equal(after.main, 'Answer the 3 you left', 'the two problems and the algorithm practice');
    assert.deepEqual(errors(seen), []);
  } finally {
    await tab.close();
  }
});
