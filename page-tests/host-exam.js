// node --test page-tests/host-exam.js (npm run test:host runs it with the others)
//
// A test, in the page: one Claude wrote with the exam tool, and the short one at the end of a lesson, of the new cases nobody
// has been asked. No help and no marks until it is handed in; then what to go over, why each answer is right, and the way on.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, load, openHost, until, now, primary, label, press, opened, at, toStep, client, browser, said, steady, msg } from './harness.js';
import { leaf } from './leaf.js';
import { buildLesson } from '../src/page.js';

useHost([]);
// The test in docs/examples, and the lesson it could come after (leaf.js), as the tools gave them.
const given = {};
before(async () => {
  const { research, lesson } = await leaf();
  const call = async (name, args) => {
    const result = await client.callTool({ name, arguments: args });
    assert.notEqual(result.isError, true, result.content?.[0]?.text);
    return { args, result };
  };
  const { research: id } = (await call('save_research', research)).result.structuredContent;
  given.lesson = await call('teach', { research: id, lesson });
  given.exam = await call('exam', { research: id, ...(await load('photosynthesis-test')) });
  const { problems, sources } = lesson.blocks.find((b) => b.type === 'practice');
  given.practice = await call('practice', { research: id, title: 'Photosynthesis', problems, sources });
});

const CHAT = { message: { text: {} }, updateModelContext: { text: {} } };
const FULL = { displayMode: 'fullscreen', availableDisplayModes: ['inline', 'fullscreen'] };
// Opens one of them. change: what to change in its lesson, given to the page past the server's checks. caps: what the chat
// takes; context and size: how it shows the page.
async function show(name, { change = null, caps = CHAT, context = FULL, size = { width: 1000 } } = {}) {
  const host = await openHost(caps, context, size);
  const { args, result } = structuredClone(given[name]);
  change?.(result.structuredContent);
  await host.bridge.sendToolInput({ arguments: args });
  await host.bridge.sendToolResult(result);
  await opened(host.frame);
  return host;
}
const QUESTIONS = (await load('photosynthesis-test')).questions;
const TOPICS = (await load('photosynthesis-test')).topics;
// The lesson's new cases in the order the short test has them: the first of each step, then the second, and so on.
const CASES = (await leaf()).lesson.blocks
  .flatMap((b, step) => (b.questions ?? b.problems ?? []).filter((q) => q.again).map((q, turn) => ({ ...q.again, kind: q.kind, step: step + 1, title: b.title, turn })))
  .sort((x, y) => x.turn - y.turn);

// Answers the question on a card, right or wrong, without the page's word for which.
async function give(card, q, right = true) {
  if (q.options) {
    const words = q.options[right ? q.answer : (q.answer + 1) % q.options.length];
    const at = await card.locator('.opt > span:nth-of-type(2)').evaluateAll((all, words) => all.findIndex((x) => x.textContent === words), words);
    return card.locator('.opt').nth(at).click();
  }
  if (q.kind === 'number' || q.kind === 'text') return card.locator('.answer').fill(right ? String(q.answer ?? q.accept[0]) : q.kind === 'number' ? '1' : 'chlorophyll');
  if (q.kind === 'label') {
    const names = { water: 'water', oxygen: 'oxygen', co2: 'CO₂', sugar: 'sugar' };
    for (const [k, part] of q.targets.entries()) await card.locator('select').nth(k).selectOption(names[part]);
    return;
  }
  const order = () => card.locator('.order-list .item').evaluateAll((items) => items.map((x) => x.childNodes[1].textContent));
  // Wrong: the last is brought to the top, and one more moved if that made it right.
  if (!right) {
    await card.locator('.order-list li').last().getByRole('button').first().click();
    if ((await order()).join() === q.items.join()) await card.locator('.order-list li').last().getByRole('button').first().click();
    return;
  }
  for (let k = 0; k < q.items.length; k++) for (let from = (await order()).indexOf(q.items[k]); from > k; from--) await card.locator('.order-list li').nth(from).getByRole('button').first().click();
}
// Takes the open test from its question on: how gives, for each question, true (right), false (wrong), 'unsure' (right, but
// not sure) or null (left open).
async function take(frame, questions, how) {
  for (const [i, q] of questions.entries()) {
    const answer = how(i);
    if (answer !== null) await give(now(frame), q, Boolean(answer));
    if (answer === 'unsure') await now(frame).getByLabel('Not sure').check();
    await press(frame);
  }
}
// Walks the lesson to its last card; missed: the questions got wrong, by their place in the lesson. Their review is right.
async function walk(frame, missed = []) {
  const { lesson } = given.lesson.args;
  await press(frame);
  let n = 0;
  for (const b of lesson.blocks) {
    const list = b.questions ?? b.problems;
    if (!list) await press(frame);
    for (const q of list ?? []) {
      const right = !missed.includes(n++);
      await give(now(frame), q, right);
      await press(frame);
      if (!right) {
        // Through its hint, where it has one still to give, to the answer.
        for (const name of ['Need a hint?', b.type === 'quiz' ? 'Show answer' : 'Show solution']) {
          const way = button(frame, name);
          if (await way.isVisible()) await way.click();
        }
      }
      await press(frame);
    }
  }
  for (let id; /-review$/.test((id = await at(frame))); ) {
    const [, block, i] = id.match(/^step-(.+)-(\d+)-review$/);
    const b = lesson.blocks.find((x) => x.id === block);
    const q = (b.questions ?? b.problems)[i];
    await give(now(frame), { kind: q.kind, ...(q.again ?? q) });
    await press(frame);
    await press(frame);
  }
  assert.equal(await at(frame), 'step-recap');
}
const button = (frame, name) => now(frame).getByRole('button', { name, exact: true });
// A press on the main button while it is held back.
const held = (frame) => primary(frame).click({ force: true });
const beside = (frame) => now(frame).locator(':scope > .cell > .acts > .sec > .btn').allTextContents();
const aside = (frame) => now(frame).locator('.why-off').textContent();
const heading = (frame) => now(frame).locator('h2').innerText();
// The rail: what each row says to a screen reader, and its mark.
const rail = (frame) => frame.locator('#chips .chip').evaluateAll((rows) => rows.map((row) => `${row.getAttribute('aria-label')}${row.querySelector('.disc') ? ` (${row.querySelector('.disc').classList[1]})` : ''}`));
// The results as they read: under each title its rows, each as the topic, how it went, its marks and its button.
const results = (frame) =>
  frame.locator('#step-results').evaluate((card) => {
    const words = (el) => el?.textContent.replace(/\s+/g, ' ').trim() ?? '';
    const row = (li) => [words(li.querySelector('.t')), words(li.querySelector('.caption')), [...li.querySelectorAll('.marks > *')].map((m) => (m.matches('.disc') ? m.classList[1] : 'open')).join(' '), words(li.querySelector('.btn'))].filter(Boolean).join(' | ');
    return { score: words(card.querySelector('.score')), ...Object.fromEntries([...card.querySelectorAll('.by-topic')].map((ul) => [words(ul.previousElementSibling), [...ul.children].map(row)])) };
  });
// Everything in the page but its own script and styles: what shows, what is hidden, names and tooltips.
const everything = (frame) =>
  frame.evaluate(() => {
    const copy = document.documentElement.cloneNode(true);
    for (const part of copy.querySelectorAll('script, style')) part.remove();
    return copy.outerHTML.replace(/&amp;/g, '&');
  });
const told = (seen) => JSON.parse(seen.context.at(-1).replace(/^.*?\(JSON\): /, ''));

// ---- A test from Claude ------------------------------------------------------------------------------------------------

test('while a test is written and on its first card, no topic and no question is anywhere in the page: only its subject, its level and how many there are', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CHAT, { ...FULL, toolInfo: { tool: { name: 'exam', inputSchema: { type: 'object' } } } }, { width: 1000 });
  try {
    const { args, result } = given.exam;
    const none = async (when) => {
      const page = await everything(frame);
      for (const words of [...args.topics.map((t) => t.name), ...args.questions.map((q) => q.q)]) assert.ok(!page.includes(words), `${when}: “${words}”`);
    };
    await until(() => msg(frame), (text) => text === 'Writing your test', 'the tool’s name to say that it is a test');
    assert.ok(await frame.locator('#wait-tip').isVisible());
    await bridge.sendToolInputPartial({ arguments: { ...args, questions: args.questions.slice(0, 5) } });
    await until(() => frame.locator('#wait-size').textContent(), (text) => text === '5 questions so far · first year of biology at school', 'the count');
    assert.equal(await frame.locator('#wait-goal').textContent(), 'Photosynthesis');
    await none('being written');
    await bridge.sendToolInput({ arguments: args });
    await until(() => msg(frame), (text) => text === 'Checking your test', 'the whole call');
    await none('being checked');
    await bridge.sendToolResult(result);
    await opened(frame);
    assert.equal(await now(frame).locator('.body').innerText(), '10 questions · about 8 min · first year of biology at school\n\nNo help and no marks until you hand it in. You can skip, go back, or hand it in early.');
    assert.equal(await label(frame), 'Start');
    await none('the first card');
    assert.doesNotMatch(seen.context.join('\n'), /Counting with the equation|calvin cycle/i, 'nor is Claude told');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('the wait goes by each call: a lesson after a test is a lesson again, and a call that fails names what failed', { timeout: 60000 }, async () => {
  const { tab, frame, bridge } = await openHost(CHAT, FULL, { width: 1000 });
  try {
    await bridge.sendToolInputPartial({ arguments: { research: 'r', title: 'Photosynthesis', level: 'x' } });
    await until(() => msg(frame), (text) => text === 'Writing your test', 'a test, by its fields');
    await bridge.sendToolInputPartial({ arguments: { research: 'r', lesson: { topic: 'Leaves', goal: 'x' } } });
    await until(() => msg(frame), (text) => text === 'Writing your lesson', 'a lesson');
    assert.equal(await frame.locator('#wait-tip').isVisible(), false);
    assert.ok(await frame.locator('#wait-plan').isVisible());
    await bridge.sendToolInput({ arguments: given.exam.args });
    await bridge.sendToolCancelled({ reason: 'user' });
    await until(() => frame.locator('#msg-title').textContent(), (text) => text === 'The test was stopped', 'what was stopped');
  } finally {
    await tab.close();
  }
});

test('while a test runs, nothing says a topic, a source, a reason or a right answer, to the student or to Claude, and there is no Ask', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await show('exam');
  try {
    await press(frame);
    for (const [i, q] of QUESTIONS.entries()) {
      assert.equal(await heading(frame), `Question ${i + 1} of 10`);
      assert.equal(await label(frame), i === 9 ? 'Finish' : 'Next');
      assert.deepEqual(await beside(frame), i ? ['Back'] : []);
      await give(now(frame), q, i % 2 === 0);
      const page = await everything(frame);
      const secrets = [...TOPICS.map((t) => t.name), q.because, ...(q.why ?? []), ...(q.solution ?? []), ...(q.wrong ?? []).map((w) => w.why)].filter(Boolean);
      for (const words of secrets) assert.ok(!page.includes(words), `question ${i + 1} gives away “${words}”`);
      assert.equal(await now(frame).locator('.cites, .band:not([hidden]), .disc').count(), 0, 'no source and no mark');
      assert.equal(await frame.locator('#ask-btn').isVisible(), false);
      await press(frame);
    }
    assert.equal(await frame.locator('#ask-btn').isVisible(), false);
    const all = seen.context.join('\n');
    assert.doesNotMatch(all, /stroma|18|Counting with|Which of these/i);
    assert.deepEqual(told(seen), { test: 'Photosynthesis', level: 'first year of biology at school', research: given.exam.args.research, handedIn: false, answered: '10 of 10', step: 'hand in' });
    await button(frame, 'Hand in').click();
    assert.ok(await frame.locator('#ask-btn').isVisible(), 'Ask is back');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('an answer can be given, changed, left open or doubted; the list of steps has a dot for one given and ? for one doubted, and the last card says what is open', { timeout: 60000 }, async () => {
  const { tab, frame } = await show('exam');
  try {
    await press(frame);
    await press(frame); // 1 left open
    await give(now(frame), QUESTIONS[1], false);
    await give(now(frame), QUESTIONS[1]); // 2 changed
    await press(frame);
    await give(now(frame), QUESTIONS[2]);
    await now(frame).getByLabel('Not sure').check(); // 3 doubted
    await press(frame);
    await give(now(frame), QUESTIONS[3]);
    await now(frame).locator('.answer').fill(''); // 4 taken back
    await press(frame);
    await press(frame); // 5, the order as it was dealt
    assert.deepEqual((await rail(frame)).slice(1, 7), ['Question 1, not answered', 'Question 2, answered (given)', 'Question 3, not sure (unsure)', 'Question 4, not answered', 'Question 5, not answered', 'Question 6']);
    await toStep(frame, -1);
    assert.equal(await heading(frame), '2 of 10 answered');
    assert.equal((await now(frame).locator('.still').innerText()).replace(/\s+/g, ' '), 'Not answered 1 4 5 6 7 8 9 10 Not sure 3');
    // A number goes to its question, and the way on leads back here.
    await button(frame, 'Question 4').click();
    assert.equal(await at(frame), 'step-question-4');
    assert.equal(await label(frame), 'Back to hand in');
    assert.deepEqual(await beside(frame), []);
    await give(now(frame), QUESTIONS[3]);
    await press(frame);
    assert.equal(await heading(frame), '3 of 10 answered');
    await button(frame, 'Back').click();
    assert.equal(await at(frame), 'step-question-10');
    assert.equal(await label(frame), 'Finish', 'from here on it goes as before');
    await button(frame, 'Back').click();
    assert.equal(await at(frame), 'step-question-9');
  } finally {
    await tab.close();
  }
});

test('two quick presses on Next, Back or a number on the last card are one: the card that comes under the finger is not pressed', { timeout: 60000 }, async () => {
  // The same question again and again, so that each card's buttons come where the last one's were.
  const { tab, frame } = await show('exam', { change: ({ lesson: { blocks: [b] } }) => (b.questions = b.questions.map(() => b.questions[0])) });
  try {
    const twice = async (to) => {
      await steady(frame);
      await new Promise((done) => setTimeout(done, 450)); // the last press is over
      const { x, y, width, height } = await to.boundingBox();
      await tab.mouse.dblclick(x + width / 2, y + height / 2);
      await steady(frame);
      return at(frame);
    };
    assert.equal(await twice(primary(frame)), 'step-question-1');
    await toStep(frame, 7);
    assert.equal(await twice(primary(frame)), 'step-question-8');
    assert.equal(await twice(button(frame, 'Back')), 'step-question-7');
    await toStep(frame, -1);
    assert.equal(await twice(button(frame, 'Back')), 'step-question-10');
  } finally {
    await tab.close();
  }
});

test('a box for a number holds back Next while what is in it is not one number, by the button and by Enter; empty, it is left open', { timeout: 60000 }, async () => {
  const { tab, frame } = await show('exam');
  try {
    await toStep(frame, 2);
    const box = now(frame).locator('.answer');
    await box.fill('3 x 6');
    assert.equal(await aside(frame), 'Type just one number');
    await held(frame);
    assert.equal(await at(frame), 'step-question-2');
    await box.press('Enter');
    assert.equal(await at(frame), 'step-question-2');
    assert.deepEqual((await rail(frame))[2], 'Question 2');
    await box.fill('18');
    assert.equal(await aside(frame), '');
    await box.press('Enter');
    assert.equal(await at(frame), 'step-question-3');
    await button(frame, 'Back').click();
    await box.fill('');
    await box.press('Enter');
    assert.equal(await at(frame), 'step-question-3');
    assert.deepEqual((await rail(frame))[2], 'Question 2, not answered');
  } finally {
    await tab.close();
  }
});

test('it can’t be handed in with nothing answered; after two it can, and what was left open is not called wrong', { timeout: 60000 }, async () => {
  const { tab, frame } = await show('exam');
  try {
    await toStep(frame, -1);
    assert.equal(await heading(frame), '0 of 10 answered');
    assert.equal(await aside(frame), 'Answer at least one first');
    await held(frame);
    assert.equal(await label(frame), 'Hand in');
    await toStep(frame, 1);
    await take(frame, QUESTIONS.slice(0, 2), (i) => i === 0);
    await toStep(frame, -1);
    await press(frame);
    assert.equal(await heading(frame), 'Results');
    assert.deepEqual(await results(frame), {
      score: '1 of 2 correct · 8 left open',
      'Go over these': ['Counting with the equation | 0 of 1 correct, 1 left open | wrong open | Teach me'],
      'Left open': ['What goes into each stage, and what comes out | 1 of 1 correct, 2 left open | right open open | Teach me', 'Where the oxygen comes from | 2 left open | open open | Teach me', 'How the two stages need each other | 3 left open | open open open | Teach me'],
    });
  } finally {
    await tab.close();
  }
});

test('the results have the weakest topic first, then what is known; each answer to go over says why, with only theirs and the right one left', { timeout: 90000 }, async () => {
  const { tab, frame, seen } = await show('exam');
  try {
    await press(frame);
    // Wrong: 1 (choice), 2 (number), 4 (word), 5 (order). Not sure: 6. Left open: 7 (number), 9 (choice).
    await take(frame, QUESTIONS, (i) => ({ 0: false, 1: false, 3: false, 4: false, 5: 'unsure', 6: null, 8: null })[i] ?? (i in { 6: 1, 8: 1 } ? null : true));
    await press(frame);
    assert.equal(await said(frame), 'Results. 4 of 8 correct, 2 left open, 1 not sure. To go over first: What goes into each stage, and what comes out.');
    assert.deepEqual(await results(frame), {
      score: '4 of 8 correct · 2 left open · 1 not sure',
      'Go over these': [
        'What goes into each stage, and what comes out | 0 of 3 correct | wrong wrong wrong | Teach me',
        'Counting with the equation | 0 of 1 correct, 1 left open | wrong open | Teach me',
        'How the two stages need each other | 2 of 2 correct, 1 left open, 1 not sure | right unsure open | Teach me',
      ],
      'What you know': ['Where the oxygen comes from | 2 of 2 correct | right right'],
    });
    assert.deepEqual((await rail(frame)).slice(1, 8), ['Question 1, not quite (wrong)', 'Question 2, not quite (wrong)', 'Question 3, correct (right)', 'Question 4, not quite (wrong)', 'Question 5, not quite (wrong)', 'Question 6, not sure (unsure)', 'Question 7, left open (unsure)']);
    assert.equal(await label(frame), 'See the 7 answers');
    const card = async () => (await now(frame).locator('.cell').innerText()).replace(/\s*\n\s*/g, '\n').trim().split('\n');
    const seenOn = [];
    for (let n = 1; ; n++) {
      await press(frame);
      if ((await at(frame)) === 'step-results') break;
      const lines = await card();
      assert.match(lines[0], new RegExp(`^${n} of 7 to go over · `));
      assert.equal(await now(frame).getByRole('checkbox').count(), 0);
      seenOn.push([await at(frame), lines]);
      assert.deepEqual(await beside(frame), n === 7 ? [] : ['Results']);
    }
    const by = Object.fromEntries(seenOn);
    assert.deepEqual(Object.keys(by), [1, 2, 4, 5, 6, 7, 9].map((k) => `step-question-${k}`));
    const has = (k, ...lines) => lines.forEach((line) => assert.ok(by[`step-question-${k}`].includes(line), `question ${k} says “${line}”: ${by[`step-question-${k}`].join(' / ')}`));
    const options = (k) => frame.locator(`#step-question-${k} .opt:not([hidden])`).evaluateAll((rows) => rows.map((row) => `${row.children[2].textContent}: ${row.querySelector('.tag').textContent}`).sort());
    has(1, 'Not quite', QUESTIONS[0].why[2], `Why: ${QUESTIONS[0].because}`, 'Why each wrong answer is wrong');
    assert.deepEqual(await options(1), ['ATP: Answer', 'Glucose: Yours, not quite']);
    has(2, 'Not quite', 'The answer: 18', ...QUESTIONS[1].solution, 'Mine means the same');
    has(4, 'The answer: stroma', 'Mine means the same');
    has(5, 'Not quite', `The right order: ${QUESTIONS[4].items.join(' → ')}`, `Why: ${QUESTIONS[4].because}`);
    has(6, 'Correct, but you weren’t sure', `Why: ${QUESTIONS[5].because}`);
    assert.deepEqual(await options(6), ['ATP and NADPH: , not sure']);
    has(7, 'You left this one open', 'The answer: 7.27 g (± 0.05)');
    assert.ok(!by['step-question-7'].includes('Your answer'), 'no empty box');
    has(9, 'You left this one open');
    assert.deepEqual(await options(9), ['It needs what only the light can make: Answer']);
    // Once they were looked at, on to what is weakest.
    assert.equal(await label(frame), 'Teach me the first topic');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('all correct: it says so, and there is nothing to be taught', { timeout: 60000 }, async () => {
  const { tab, frame } = await show('exam');
  try {
    await press(frame);
    await take(frame, QUESTIONS, () => true);
    assert.equal(await heading(frame), 'All 10 answered');
    await press(frame);
    assert.equal(await heading(frame), 'All 10 correct');
    const { score, ...groups } = await results(frame);
    assert.equal(score, '');
    assert.deepEqual(Object.keys(groups), ['What you know']);
    assert.equal(await label(frame), 'See the answers');
    await press(frame);
    assert.equal(await at(frame), 'step-question-1');
    await press(frame);
    assert.equal(await at(frame), 'step-question-2');
  } finally {
    await tab.close();
  }
});

test('a word marked wrong can be counted by the student’s own word, and the results follow', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await show('exam');
  try {
    await press(frame);
    await take(frame, QUESTIONS, (i) => i !== 3);
    await press(frame);
    assert.equal(await label(frame), 'See the answer');
    await press(frame);
    await button(frame, 'Mine means the same').click();
    assert.match(await now(frame).locator('.comment').innerText(), /^Counted as correct\s+The answer: stroma/);
    assert.equal(await now(frame).locator('.typed .disc').getAttribute('class'), 'disc right');
    assert.equal(await now(frame).evaluate((step) => document.activeElement === step.querySelector('[data-primary]')), true, 'the keyboard goes on to the main button');
    await until(() => told(seen).countedRightByTheStudent, Boolean, 'Claude to be told');
    assert.deepEqual(told(seen).countedRightByTheStudent, [{ question: 4, said: 'chlorophyll', answer: 'stroma' }]);
    await toStep(frame, -1);
    assert.equal(await heading(frame), 'All 10 correct');
  } finally {
    await tab.close();
  }
});

test('Teach me sends one message, also for two quick presses, with what went wrong there and which topic comes next; what became of it stands under its row', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await show('exam');
  try {
    await press(frame);
    await take(frame, QUESTIONS, (i) => (i === 1 ? false : i === 5 ? 'unsure' : i === 6 ? null : true));
    await press(frame);
    const to = now(frame).getByRole('button', { name: 'Teach me: Counting with the equation' });
    const box = await to.boundingBox();
    await tab.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
    await until(() => now(frame).locator('.by-topic li').first().locator('.tutor-note').textContent(), (text) => /^Check the chat/.test(text), 'the note');
    assert.deepEqual(seen.messages, [
      `Please teach me “Counting with the equation” in a short lesson: 3 or 4 steps, about 5 minutes (use the teach tool with the same research). I took a test on “Photosynthesis” and got 0 of 1 correct, 1 left open there. Question 2: “${QUESTIONS[1].q}” I said “1”. The answer: “18”. Question 7: “${QUESTIONS[6].q}” I left it open. The answer: “7.27 g (± 0.05)”. Start from what I got wrong, and end with two new questions on it. Then offer me “How the two stages need each other” the same way.`,
    ]);
    // The results are drawn again only where they change: the keyboard and the note stay.
    await to.focus();
    await frame.locator('#ask-btn').click();
    await frame.locator('#ask-btn').click();
    assert.ok(await now(frame).locator('.by-topic .tutor-note').isVisible());
    await now(frame).getByRole('button', { name: 'Teach me: How the two stages need each other' }).click();
    await until(() => seen.messages.length, (n) => n === 2, 'the second message');
    assert.match(seen.messages[1], /which is right, but I was not sure\. Start from what I was not sure of, and end with two new questions on it\. Then offer me “Counting with the equation” the same way\.$/);
  } finally {
    await tab.close();
  }
});

test('Ask, once it is handed in: what to go over first, and whether an answer could be right too', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await show('exam');
  try {
    await press(frame);
    await take(frame, QUESTIONS, (i) => i > 1);
    await press(frame);
    const asks = async () => {
      await frame.locator('#ask-btn').click();
      return now(frame).locator('.ask-list .btn-row').allTextContents();
    };
    assert.deepEqual(await asks(), ['What should I go over first, and why?', 'Make me a plan until my exam.', 'What do my mistakes have in common?']);
    await now(frame).locator('.ask-list .btn-row').first().click();
    await until(() => seen.messages.length, (n) => n === 1, 'the message');
    assert.match(seen.messages[0], /^I took the test “Photosynthesis”\. My results: 8 of 10 correct\. By topic: “Counting with the equation” 1 of 2 correct; .* What should I go over first, and why\?$/);
    await press(frame);
    assert.deepEqual(await asks(), ['Why is my answer wrong?', 'Could my answer be right too?', 'Can you explain the idea behind this?', 'Can you ask me another one like this?']);
    await now(frame).locator('.ask-list .btn-row').nth(1).click();
    await until(() => seen.messages.length, (n) => n === 2, 'the message');
    assert.equal(seen.messages[1], `I took the test “Photosynthesis” and am looking at its answers. Question 1 of 10: “${QUESTIONS[0].q}” I answered “Glucose”, but it wasn’t right. The answer was “ATP”. Could my answer be right too? Check it against the sources and tell me plainly.`);
  } finally {
    await tab.close();
  }
});

test('all of a test on one page: a number that can’t be read says so, the keyboard keeps its place, and handing it in marks every card', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await show('exam');
  try {
    await frame.locator('#settings-btn').click();
    await frame.locator('label.seg', { hasText: 'Whole test' }).click();
    await frame.locator('#settings-done').click();
    const card = (k) => frame.locator(`#step-question-${k}`);
    await give(card(1), QUESTIONS[0], false);
    await card(2).locator('.answer').fill('2 or 3');
    assert.equal(await card(2).locator('.why-off').innerText(), 'Type just one number');
    assert.equal(await card(3).locator('.acts').isVisible(), false);
    await card(2).locator('.answer').fill('18');
    assert.equal(await card(2).locator('.acts').isVisible(), false);
    const last = frame.locator('#step-results');
    assert.equal(await last.locator('h2').innerText(), '2 of 10 answered');
    await last.locator('[data-primary]').click();
    assert.equal(await last.locator('h2').innerText(), 'Results');
    assert.match(await card(1).innerText(), /Not quite/);
    assert.match(await card(3).innerText(), /You left this one open/);
    // A result that changes elsewhere on the page leaves the keyboard on its row.
    const teach = last.getByRole('button', { name: 'Teach me: Where the oxygen comes from' });
    await teach.focus();
    await frame.locator('#step-question-1 summary').evaluate((line) => line.click());
    assert.equal(await teach.evaluate((b) => b === document.activeElement), true);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a test is taken by the keyboard alone: letters pick, Enter goes on, Space doubts', { timeout: 60000 }, async () => {
  const { tab, frame } = await show('exam');
  try {
    const key = async (k) => (await steady(frame), tab.keyboard.press(k));
    await now(frame).locator('h2').focus();
    await key('Enter');
    assert.equal(await at(frame), 'step-question-1');
    await key('b');
    await key('Tab');
    await key('Space');
    assert.equal(await now(frame).getByLabel('Not sure').isChecked(), true);
    await key('Enter');
    assert.equal(await at(frame), 'step-question-2');
    await key('Tab');
    await tab.keyboard.type('18');
    await key('Enter');
    assert.equal(await at(frame), 'step-question-3');
    for (let k = 3; k <= 10; k++) await key('Alt+ArrowRight');
    assert.equal(await at(frame), 'step-results');
    await key('Enter');
    assert.equal(await heading(frame), 'Results');
    await key('Enter');
    assert.equal(await at(frame), 'step-question-1');
  } finally {
    await tab.close();
  }
});

test('on a phone in the chat, a card that needs more room says so, and nothing goes past the side', { timeout: 60000 }, async () => {
  for (const width of [390, 320]) {
    const { tab, frame } = await show('exam', { context: { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'], platform: 'mobile', containerDimensions: { maxWidth: width, maxHeight: 440 } }, size: { width, touch: true } });
    try {
      const over = () => frame.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      // The marks over the card end before the buttons beside them, also where dots and rings stand among them.
      const clear = () => frame.evaluate(() => {
        const marks = [...document.querySelectorAll('#seg-track > *')].filter((x) => x.getClientRects().length).map((x) => x.getBoundingClientRect().right);
        const buttons = [...document.querySelectorAll('#bar button')].filter((x) => x.getClientRects().length).map((x) => x.getBoundingClientRect().left);
        return marks.length > 3 && buttons.length > 1 && Math.max(...marks) <= Math.min(...buttons);
      });
      assert.equal(await over(), 0);
      await press(frame);
      await steady(frame);
      assert.ok(await frame.locator('#room').isVisible());
      for (let k = 1; k < 10; k++) {
        if (k !== 5) await give(now(frame), QUESTIONS[k - 1]);
        if (k > 6) await now(frame).getByLabel('Not sure').check();
        await press(frame);
        await steady(frame);
        assert.equal(await over(), 0, `question ${k + 1} at ${width}px`);
        assert.ok(await clear(), `the marks at question ${k + 1} at ${width}px`);
      }
    } finally {
      await tab.close();
    }
  }
});

test('a name with hyphens beside a digit goes to the next line whole', { timeout: 60000 }, async () => {
  const name = '1-bromo-2,2-dimethylpropane';
  const { tab, frame } = await show('exam', { change: ({ lesson }) => (lesson.blocks[0].questions[0].q = `Which of these comes out when you heat ${name}?`), size: { width: 390 } });
  try {
    await press(frame);
    const word = now(frame).locator('.whole-name');
    assert.equal(await word.textContent(), `${name}?`);
    assert.equal(await word.evaluate((span) => span.getClientRects().length), 1);
    assert.ok(await word.evaluate((span) => span.getBoundingClientRect().height < 40), 'on one line');
  } finally {
    await tab.close();
  }
});

// ---- The short test at a lesson's end ----------------------------------------------------------------------------------

test('a lesson with nothing missed ends with Test me: its new cases, one of each step in turn, at once, and with no word to the chat', { timeout: 90000 }, async () => {
  const { tab, frame, seen } = await show('lesson');
  try {
    await walk(frame);
    assert.equal(await label(frame), 'Test me');
    assert.equal(await aside(frame), '8 questions · about 5 min');
    assert.deepEqual(await beside(frame), ['Practise more']);
    await press(frame);
    assert.equal(await heading(frame), 'Question 1 of 8');
    assert.match(await now(frame).locator('.body').innerText(), /^No help and no marks until you hand it in\./);
    assert.deepEqual(await beside(frame), ['Back to the lesson']);
    assert.equal(await frame.locator('#ask-btn').isVisible(), false);
    const asked = [];
    for (const [i, q] of CASES.entries()) {
      asked.push(await now(frame).locator('.q').innerText());
      // Halfway, back to the lesson and on again where they were.
      if (i === 3) {
        await toStep(frame, 0);
        await button(frame, 'Back to the lesson').click();
        assert.equal(await at(frame), 'step-recap');
        assert.equal(await aside(frame), '3 of 8 answered');
        assert.ok(await frame.locator('#ask-btn').isVisible());
        assert.deepEqual(told(seen).shortTest, { handedIn: false, answered: '3 of 8' });
        await press(frame);
        assert.equal(await at(frame), 'step-question-1');
        await toStep(frame, 3);
      }
      await give(now(frame), q, ![1, 4].includes(i));
      await press(frame);
    }
    assert.deepEqual(asked, CASES.map((q) => q.q));
    await press(frame);
    // Its topics are the steps, each a press away.
    assert.deepEqual(await results(frame), { score: '6 of 8 correct', 'Go over these': ['What happens at night | 0 of 2 correct | wrong wrong | Step 4'] });
    assert.deepEqual(await beside(frame), ['Back to the lesson']);
    assert.equal(await label(frame), 'See the 2 answers');
    await press(frame);
    await press(frame);
    await press(frame);
    assert.equal(await label(frame), 'Ten new ones from Claude');
    await button(frame, 'Go to step 4: What happens at night').click();
    assert.equal(await at(frame), 'step-night');
    assert.match(await now(frame).innerText(), /Put what happens in order/, 'the step as it was');
    // The lesson's last card has a line for it, and more tests come from Claude.
    await toStep(frame, -1);
    assert.equal((await now(frame).locator('.tally').innerText()).replace(/\s+/g, ' '), '9 correct');
    const line = now(frame).locator('.look-again .btn-row');
    assert.equal((await line.innerText()).replace(/\s+/g, ' ').trim(), 'Short test 6 of 8 correct');
    assert.equal(await label(frame), 'Practise more');
    assert.deepEqual(await beside(frame), ['Test me']);
    assert.deepEqual(seen.messages, []);
    await line.click();
    assert.equal(await at(frame), 'step-results');
    await press(frame);
    await until(() => seen.messages.length, (n) => n === 1, 'the message');
    const from4 = `step 4, “What happens at night”, question 1, on a new case, where I answered “The building of sugar”; step 4, “What happens at night”, question 2, on a new case, where I answered “`;
    assert.ok(seen.messages[0].startsWith(`I took a short test at the end of the lesson “Photosynthesis: the two stages”. Can you test me on this? Please make it a mock exam of 10 new questions at my level (use the exam tool with the same research; if you don’t have it, the practice tool). My results so far: questions: 6 of 6 right first time; practice problems: 3 of 3 right first time; in a short test on new cases: 6 of 8 correct. Ask again, on new cases, what I missed the first time: ${from4}`), seen.messages[0]);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('with something missed, also once the review has put it right, Practise more comes first and is aimed at it; the short test leaves out what the review asked', { timeout: 90000 }, async () => {
  const { tab, frame, seen } = await show('lesson');
  try {
    await walk(frame, [1, 7]); // the first question of step 4, the second problem of step 6
    assert.equal(await label(frame), 'Practise more');
    assert.deepEqual(await beside(frame), ['Test me']);
    const missed = 'step 4, “What happens at night”, question 1, where I answered “The CO₂ in the air”; step 6, “Count with the equation”, problem 2, where I answered “chlorophyll”';
    const went = 'questions: 5 of 6 right first time; practice problems: 2 of 3 right first time; in the review: 2 of 2 right';
    // Two quick presses are one.
    const box = await primary(frame).boundingBox();
    await tab.mouse.dblclick(box.x + 20, box.y + box.height / 2);
    await until(() => seen.messages.length, (n) => n === 1, 'the message');
    assert.deepEqual(seen.messages, [`Please give me more practice on Photosynthesis: the two stages (use the practice tool), aimed at what I missed the first time: ${missed}. My results: ${went}.`]);
    // Ask's first line sends what Test me would.
    await until(() => now(frame).locator('#tutor-note').textContent(), (text) => /^Check the chat/.test(text), 'the first message to be through');
    await frame.locator('#ask-btn').click();
    assert.deepEqual(await now(frame).locator('.ask-list .btn-row').allTextContents(), ['Can you test me on this?', 'What should I learn next?', 'Where is this used in real life?']);
    await now(frame).locator('.ask-list .btn-row').first().click();
    await until(() => seen.messages.length, (n) => n === 2, 'the message');
    assert.equal(seen.messages[1], `I’ve finished the lesson “Photosynthesis: the two stages”. Can you test me on this? Please make it a mock exam of 10 new questions at my level (use the exam tool with the same research; if you don’t have it, the practice tool). My results so far: ${went}. Ask again, on new cases, what I missed the first time: ${missed}.`);
    await button(frame, 'Test me').click();
    assert.equal(await heading(frame), 'Question 1 of 6');
    const asked = [];
    for (let k = 0; k < 6; k++) {
      asked.push(await now(frame).locator('.q').innerText());
      await press(frame);
    }
    const fresh = CASES.filter((q) => !(q.step === 4 && q.turn === 0) && !(q.step === 6 && q.turn === 1));
    assert.deepEqual([...asked].sort(), fresh.map((q) => q.q).sort());
  } finally {
    await tab.close();
  }
});

test('with fewer than four new cases left, Test me asks Claude; where the chat takes no message, its text is there to copy', { timeout: 90000 }, async () => {
  const { tab, frame } = await show('lesson', {
    caps: {},
    change: ({ lesson }) => {
      for (const b of lesson.blocks) for (const q of b.problems ?? (b.id === 'night' ? b.questions : [])) delete q.again;
    },
  });
  try {
    await walk(frame);
    assert.equal(await label(frame), 'Practise more', 'nothing is here to be tested with at once');
    await button(frame, 'Test me').click();
    assert.equal(await at(frame), 'step-recap');
    assert.match(await frame.locator('#copy-text').inputValue(), /^I’ve finished the lesson “Photosynthesis: the two stages”\. Can you test me on this\? Please make it a mock exam/);
  } finally {
    await tab.close();
  }
});

test('all of a lesson on one page: the short test takes the page, and the lesson comes back at the step it was left for', { timeout: 90000 }, async () => {
  const { tab, frame, seen } = await show('lesson', { size: { width: 1000, height: 900 } });
  try {
    await walk(frame);
    await frame.locator('#settings-btn').click();
    await frame.locator('label.seg', { hasText: 'Whole lesson' }).click();
    await frame.locator('#settings-done').click();
    await frame.locator('#step-recap [data-primary]').click();
    assert.equal(await frame.locator('#steps > .step').count(), 9);
    await give(frame.locator('#step-question-2'), CASES[1], false);
    await frame.locator('#step-results [data-primary]').click();
    await frame.locator('#step-results').getByRole('button', { name: 'Go to step 4: What happens at night' }).click();
    assert.equal(await frame.locator('#steps > .step').count(), 8);
    await until(() => frame.locator('#step-night').evaluate((step) => step.getBoundingClientRect().top), (top) => top >= 0 && top < 200, 'step 4 to be up');
    assert.equal(await frame.locator('#chips [aria-current]').getAttribute('data-step'), 'night');
    assert.equal((await frame.locator('#step-recap .look-again').innerText()).replace(/\s+/g, ' ').trim(), 'Short test 0 of 1 correct, 7 left open');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('Start over, in a short test, starts the lesson over', { timeout: 90000 }, async () => {
  const { tab, frame } = await show('lesson');
  try {
    await walk(frame);
    await press(frame);
    await give(now(frame), CASES[0]);
    await frame.locator('#settings-btn').click();
    await frame.getByRole('button', { name: 'Start over' }).click();
    await frame.getByRole('button', { name: 'Clear and start again' }).click();
    assert.equal(await at(frame), 'step-goal');
    assert.equal(await frame.locator('#chips .disc').count(), 0);
    assert.ok(await frame.locator('#ask-btn').isVisible());
  } finally {
    await tab.close();
  }
});

test('a set of practice problems has Test me beside Practise more, from Claude; a lesson on a skill has none', { timeout: 60000 }, async () => {
  const set = await show('practice');
  try {
    const { frame, seen } = set;
    await press(frame);
    for (const q of given.practice.args.problems) {
      await give(now(frame), q);
      await press(frame);
      await press(frame);
    }
    assert.equal(await label(frame), 'Practise more');
    assert.deepEqual(await beside(frame), ['Test me']);
    await button(frame, 'Test me').click();
    await until(() => seen.messages.length, (n) => n === 1, 'the message');
    assert.match(seen.messages[0], /^I’ve finished the practice set “Photosynthesis”\. Can you test me on this\?/);
  } finally {
    await set.tab.close();
  }
  const skill = await show('lesson', { change: (r) => (r.brief.kind = 'skill') });
  try {
    const { frame } = skill;
    await walk(frame);
    assert.equal(await label(frame), 'Practise more');
    assert.deepEqual(await beside(frame), []);
    await frame.locator('#ask-btn').click();
    assert.equal(await now(frame).locator('.ask-list .btn-row').first().textContent(), 'Can you quiz me on this lesson?');
  } finally {
    await skill.tab.close();
  }
});

test('on a page of its own, a test’s Teach me and a lesson’s Test me open in Claude, with no tool named', { timeout: 60000 }, async () => {
  const open = async (name) => {
    const { lesson, brief } = given[name].result.structuredContent;
    const html = await buildLesson({ lesson, brief, media: {} });
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 900 }, reducedMotion: 'reduce' });
    const opens = [];
    await ctx.route(/^https?:/, (r) => r.abort());
    await ctx.route('https://lesson.test/', (r) => r.fulfill({ contentType: 'text/html', body: html }));
    await ctx.route('https://claude.ai/**', (r) => (opens.push(new URL(r.request().url()).searchParams.get('q')), r.fulfill({ contentType: 'text/html', body: 'Claude' })));
    const page = await ctx.newPage();
    await page.goto('https://lesson.test/');
    await page.waitForSelector('html[data-ready]');
    return { ctx, page, text: () => until(() => opens.at(-1), Boolean, 'Claude to open') };
  };
  const exam = await open('exam');
  try {
    const { page, text } = exam;
    await primary(page).click();
    await give(now(page), QUESTIONS[0], false);
    await page.locator('#chips .chip').last().click();
    await primary(page).click();
    await now(page).getByRole('button', { name: 'Teach me: What goes into' }).click();
    assert.match(await text(), /^Please teach me “What goes into each stage, and what comes out” in a short lesson: 3 or 4 steps, about 5 minutes\. I took a test on “Photosynthesis”/);
  } finally {
    await exam.ctx.close();
  }
  const lesson = await open('lesson');
  try {
    const { page, text } = lesson;
    await page.locator('#chips .chip').last().click();
    await page.locator('#ask-btn').click();
    await now(page).locator('.ask-list .btn-row').first().click();
    assert.match(await text(), /Can you test me on this\? Please make it a mock exam of 10 new questions at my level, one at a time, and mark them all at the end\./);
  } finally {
    await lesson.ctx.close();
  }
});
