// node --test page-tests/host-exam.js (npm run test:host runs it with the others)
//
// A test, in the page: one Claude wrote with the exam tool, and the short one at the end of a lesson, of the new cases nobody
// has been asked. No help and no marks until it is handed in; then what to go over, why each answer is right, and the way on.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { useHost, load, openHost, until, now, primary, label, press, opened, at, toStep, client, browser, said, steady, setWidth, msg, claude, paintChat, CHATS, lowContrast, servePython } from './harness.js';
import { leaf, give, walk as walkLeaf } from './leaf.js';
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

const PYTHON = /cdn\.jsdelivr\.net/;
const CHAT = { message: { text: {} }, updateModelContext: { text: {} } };
const FULL = { displayMode: 'fullscreen', availableDisplayModes: ['inline', 'fullscreen'] };
// Opens one of them. change: what to change in its lesson, given to the page past the server's checks. caps: what the chat
// takes; context and size: how it shows the page. python: whether the page gets Python, where a lesson has a program.
async function show(name, { change = null, caps = CHAT, context = FULL, size = { width: 1000 }, python = false } = {}) {
  const host = await openHost(caps, context, size);
  if (python) await servePython(host.tab);
  else await host.tab.route(PYTHON, (route) => route.abort());
  const { args, result } = structuredClone(given[name]);
  change?.(result.structuredContent);
  await host.bridge.sendToolInput({ arguments: args });
  await host.bridge.sendToolResult(result);
  await opened(host.frame);
  return host;
}
// The same as a file on the student's own computer, with no chat: the last question sent to Claude (text), and the browser's
// own storage, which a frame in a chat may not have. more: other lessons, each a file of its own beside it.
async function alone(name, { change = null, more = [], size = { width: 1000, height: 900 } } = {}) {
  const { lesson, brief } = structuredClone(given[name].result.structuredContent);
  change?.(lesson);
  const dir = await mkdtemp(join(tmpdir(), 'learn-exam-page-'));
  const files = [];
  for (const [k, one] of [lesson, ...more].entries()) {
    files.push(join(dir, `lesson-${k}.html`));
    await writeFile(files[k], await buildLesson({ lesson: one, brief, media: {} }));
  }
  const ctx = await browser.newContext({ viewport: size, reducedMotion: 'reduce' });
  const opens = [];
  const errors = [];
  await ctx.route(/^https?:/, (r) => r.abort());
  await ctx.route('https://claude.ai/**', (r) => (opens.push(new URL(r.request().url()).searchParams.get('q')), r.fulfill({ contentType: 'text/html', body: 'Claude' })));
  const tab = async () => {
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    const ready = () => page.waitForSelector('html[data-ready]');
    const goTo = async (k) => (await page.goto(pathToFileURL(files[k]).href), await ready());
    await goTo(0);
    return { page, goTo, again: async () => (await page.reload(), await ready()) };
  };
  const { page, goTo, again } = await tab();
  return {
    page,
    errors,
    goTo,
    again,
    tab,
    text: () => until(() => opens.at(-1), Boolean, 'Claude to open'),
    close: async () => (await ctx.close(), await rm(dir, { recursive: true, force: true })),
  };
}
const QUESTIONS = (await load('photosynthesis-test')).questions;
const TOPICS = (await load('photosynthesis-test')).topics;
// The lesson's new cases in the order the short test has them: the first of each step, then the second, and so on.
const CASES = (await leaf()).lesson.blocks
  .flatMap((b, step) => (b.questions ?? b.problems ?? []).filter((q) => q.again).map((q, turn) => ({ ...q.again, kind: q.kind, step: step + 1, title: b.title, turn })))
  .sort((x, y) => x.turn - y.turn);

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
// Walks the lesson to its last card (leaf.js).
const walk = (frame, missed) => walkLeaf(frame, given.lesson.args.lesson, missed);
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
    const row = (li) => [words(li.querySelector('.t')), words(li.querySelector('.caption > [aria-hidden]:not(.marks)')), [...li.querySelectorAll('.marks > *')].map((m) => (m.matches('.disc') ? m.classList[1] : 'open')).join(' '), words(li.querySelector('.btn'))].filter(Boolean).join(' | ');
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

test('what is wrong with a test is for Claude alone: the page says only that it isn’t ready, or can’t be shown', { timeout: 90000 }, async () => {
  const why = 'Test refused. Fix these, then send the whole test again:\n- questions[3].accept: "stroma" can be read in questions[7]';
  const { tab, frame, bridge, seen } = await openHost(CHAT, FULL, { width: 1000 });
  const none = async (heading) => {
    await until(() => frame.locator('#msg-title').textContent(), (text) => text === heading, heading);
    assert.ok(await frame.locator('#msg-more').isHidden(), 'no Details');
    assert.ok((await msg(frame)).length > 20, 'a line for the student');
    assert.doesNotMatch(await everything(frame), /stroma|questions\[/);
  };
  try {
    await bridge.sendToolInput({ arguments: given.exam.args });
    await bridge.sendToolResult({ isError: true, content: [{ type: 'text', text: why }] });
    await none('The test isn’t ready');
    // Also while a lesson is on the page.
    await bridge.sendToolInput({ arguments: given.lesson.args });
    await bridge.sendToolResult(given.lesson.result);
    await opened(frame);
    await bridge.sendToolInput({ arguments: given.exam.args });
    await bridge.sendToolResult({ isError: true, content: [{ type: 'text', text: why }] });
    await none('The test isn’t ready');
    // One the page can't read: Claude is told what it found, the student's message to Claude has none of it.
    const broken = structuredClone(given.exam.result);
    for (const q of broken.structuredContent.lesson.blocks[0].questions) q.topic = 'stroma';
    await bridge.sendToolResult(broken);
    await none('This test can’t be shown');
    await until(() => seen.context.at(-1), (text) => /What the page found:\n.*topic/s.test(text), 'Claude to be told');
    await frame.locator('#retry-row button').click();
    await until(() => seen.messages.length, (n) => n === 1, 'the message');
    assert.doesNotMatch(seen.messages[0], /topic|stroma|questions/);
    // A lesson's Details stay.
    await bridge.sendToolInput({ arguments: given.lesson.args });
    await bridge.sendToolResult({ isError: true, content: [{ type: 'text', text: 'Lesson refused. Fix these: x.' }] });
    await until(() => frame.locator('#msg-detail').textContent(), (text) => text === 'Lesson refused. Fix these: x.', 'the details');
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
    await until(() => told(seen).step, (step) => step === 'hand in', 'Claude to be told of the last card');
    const all = seen.context.join('\n').replaceAll(given.exam.args.research, ''); // the research's id is digits by chance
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
    assert.equal(await aside(frame), 'Type one number, like 2.5');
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
    assert.equal(await said(frame), 'Results. 4 of 8 correct, 2 left open, 1 not sure. Go over this first. What goes into each stage, and what comes out.');
    assert.deepEqual(await results(frame), {
      score: '4 of 8 correct · 2 left open · 1 not sure',
      'Go over these': [
        'What goes into each stage, and what comes out | 0 of 3 correct | wrong wrong wrong | Teach me',
        'Counting with the equation | 0 of 1 correct, 1 left open | wrong open | Teach me',
        'How the two stages need each other | 2 of 2 correct, 1 left open | unsure open right | Teach me',
      ],
      'What you know': ['Where the oxygen comes from | 2 of 2 correct | right right'],
    });
    assert.deepEqual((await rail(frame)).slice(1, 8), ['Question 1, not quite (wrong)', 'Question 2, not quite (wrong)', 'Question 3, correct (right)', 'Question 4, not quite (wrong)', 'Question 5, not quite (wrong)', 'Question 6, not sure (unsure)', 'Question 7, left open (open)']);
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
    has(1, 'Not quite', QUESTIONS[0].why[2], `Why? ${QUESTIONS[0].because}`, 'Notes on the wrong answers');
    assert.deepEqual(await options(1), ['ATP: Answer', 'Glucose: Yours, not quite']);
    has(2, 'Not quite', 'The answer is 18.', ...QUESTIONS[1].solution);
    assert.ok(!by['step-question-2'].includes('Mine means the same'), '1 is not another way to write 18');
    has(4, 'The answer is stroma.', 'Mine means the same');
    has(5, 'Not quite', 'The right order', ...QUESTIONS[4].items, `Why? ${QUESTIONS[4].because}`);
    assert.deepEqual(await frame.locator('#step-question-5 .comment ol > li').allTextContents(), QUESTIONS[4].items, 'the right order is a list');
    has(6, 'Correct, but you weren’t sure', `Why? ${QUESTIONS[5].because}`);
    assert.deepEqual(await options(6), ['ATP and NADPH: , not sure']);
    has(7, 'You left this one open', 'The answer is 7.27 g.', 'Anything from 7.22 to 7.32 counts.');
    assert.ok(!by['step-question-7'].includes('Your answer'), 'no empty box');
    has(9, 'You left this one open');
    assert.deepEqual(await options(9), ['It needs what only the light can make: Answer']);
    // Once they were looked at, on to what is weakest.
    assert.equal(await label(frame), 'Teach me “What goes into each stage, and what comes out”');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('what the student’s own notes get wrong stands on the results, whatever was missed, and nowhere before', { timeout: 120000 }, async () => {
  const changes = (frame) => frame.locator('#step-results .to-change > li').evaluateAll((rows) => rows.map((li) => [...li.children].map((p) => p.textContent)));
  const [oxygen] = given.exam.result.structuredContent.brief.corrections;
  const night = { text: 'Your notes say the Calvin cycle runs at night. But it stops soon after the light goes off.', sources: [3, 6] };
  const LIST = [[oxygen.text, 'Your notes, Light reactions · Source 7'], [night.text, 'Your notes, Calvin cycle · Source 6']];
  for (const right of [true, false]) {
    const { tab, frame, seen } = await show('exam', { change: (data) => data.brief.corrections.push(night) });
    try {
      const none = async (when) => {
        const page = await everything(frame);
        for (const { text } of [oxygen, night]) for (const where of [page, ...seen.context, ...seen.messages]) assert.ok(!where.includes(text.slice(0, 40)), `${when}: ${text}`);
        assert.ok(!page.includes('What to change'), when);
      };
      await none('on the first card');
      await press(frame);
      await take(frame, QUESTIONS, (i) => right || i !== 1);
      assert.equal(await at(frame), 'step-results');
      await none('on the way to handing it in');
      await press(frame);
      assert.equal(await heading(frame), right ? 'All 10 correct' : 'Results');
      assert.deepEqual(await changes(frame), LIST);
      assert.equal(await now(frame).locator('.results h3', { hasText: 'What to change in your notes' }).count(), 1);
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
  // They are there again as a test handed in is opened again.
  const { page, again, close } = await alone('exam');
  try {
    await press(page);
    await take(page, QUESTIONS, () => true);
    await press(page);
    await again();
    assert.equal(await at(page), 'step-results');
    assert.deepEqual(await changes(page), LIST.slice(0, 1));
  } finally {
    await close();
  }
  // Without any, no heading for them.
  const { tab, frame } = await show('exam', { change: (data) => delete data.brief.corrections });
  try {
    await press(frame);
    await take(frame, QUESTIONS, () => true);
    await press(frame);
    assert.equal(await frame.locator('.to-change').count(), 0);
    assert.ok(!(await everything(frame)).includes('What to change'));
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

test('a word marked wrong can be counted by the student’s own word, and taken back; the results say it apart from the page’s own count', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await show('exam');
  const held = (name) => now(frame).evaluate((step, name) => document.activeElement.textContent === name && step.contains(document.activeElement), name);
  try {
    await press(frame);
    await take(frame, QUESTIONS, (i) => i !== 3);
    await press(frame);
    assert.equal(await label(frame), 'See the answer');
    await press(frame);
    assert.equal(await label(frame), 'Back to the results');
    // Two quick presses count it, and don't take it back at once.
    const box = await button(frame, 'Mine means the same').boundingBox();
    await tab.mouse.dblclick(box.x + 20, box.y + box.height / 2);
    assert.match(await now(frame).locator('.comment').innerText(), /^Counted as correct\s+The answer is stroma\./);
    assert.equal(await now(frame).locator('.typed .disc').getAttribute('class'), 'disc right');
    assert.ok(await held('Undo'), 'the keyboard stays on what takes it back');
    assert.equal(await label(frame), 'Back to the results', 'not on to a question that was right');
    await until(() => told(seen).countedRightByTheStudent, Boolean, 'Claude to be told');
    assert.deepEqual(told(seen).countedRightByTheStudent, [{ question: 4, said: 'chlorophyll', answer: 'stroma' }]);
    assert.equal(told(seen).results, '9 of 10 correct, 1 counted by the student');
    await button(frame, 'Undo').press('Enter');
    assert.match(await now(frame).locator('.comment').innerText(), /^Not quite/);
    assert.equal(await now(frame).locator('.typed .disc').getAttribute('class'), 'disc wrong');
    assert.ok(await held('Mine means the same'));
    await until(() => told(seen).results, (text) => text === '9 of 10 correct', 'Claude to be told');
    await tab.keyboard.press('Enter');
    await press(frame);
    assert.equal(await heading(frame), 'Results');
    const how = await results(frame);
    assert.equal(how.score, '9 of 10 correct · 1 counted by you');
    assert.deepEqual(Object.keys(how), ['score', 'What you know']);
    assert.equal(await label(frame), 'See the answers');
    await press(frame);
    await press(frame);
    assert.equal(await at(frame), 'step-question-2', 'all of them, where that is what was asked for');
  } finally {
    await tab.close();
  }
});

test('a right word with more round it is the student’s to decide: the answer stands beside it, and the results say so until they do', { timeout: 90000 }, async () => {
  const type = async (frame, text) => {
    await take(frame, QUESTIONS.slice(0, 3), () => true);
    await now(frame).locator('.answer').fill(text);
    await press(frame);
    await take(frame, QUESTIONS.slice(4), () => true);
    await press(frame);
  };
  const { tab, frame, seen } = await show('exam');
  try {
    await press(frame);
    await type(frame, 'stroma fluid');
    await until(() => told(seen).handedIn, Boolean, 'Claude to be told');
    assert.equal(told(seen).results, '9 of 10 correct, 1 to decide');
    assert.deepEqual(told(seen).toDecide, [{ question: 4, said: 'stroma fluid', answer: 'stroma' }]);
    assert.deepEqual(told(seen).missed, []);
    assert.equal((await results(frame)).score, '9 of 10 correct · 1 to decide');
    await press(frame);
    assert.equal(await at(frame), 'step-question-4');
    assert.match(await now(frame).locator('.comment').innerText(), /^Does yours mean the same\?\s+The answer is stroma\.\s+Mine means the same\s+/);
    assert.equal(await now(frame).locator('.typed .disc').getAttribute('class'), 'disc unsure');
    await button(frame, 'Mine means the same').press('Enter');
    assert.match(await now(frame).locator('.comment').innerText(), /^Counted as correct\s+The answer is stroma\./);
    await until(() => told(seen).results, (text) => text === '9 of 10 correct, 1 counted by the student', 'Claude to be told');
    assert.equal(told(seen).toDecide, undefined);
    await button(frame, 'Undo').press('Enter');
    assert.match(await now(frame).locator('.comment').innerText(), /^Does yours mean the same\?/);
  } finally {
    await tab.close();
  }
  const other = await show('exam');
  try {
    await press(other.frame);
    await type(other.frame, 'not the stroma');
    await press(other.frame);
    assert.match(await now(other.frame).locator('.comment').innerText(), /^Not quite\s+The answer is stroma\./);
    assert.equal(told(other.seen).results, '9 of 10 correct', 'it is not left to decide');
    assert.equal(told(other.seen).toDecide, undefined);
    await button(other.frame, 'Mine means the same').press('Enter');
    assert.match(await now(other.frame).locator('.comment').innerText(), /^Counted as correct\s+The answer is stroma\./);
  } finally {
    await other.tab.close();
  }
});

test('a question set out line by line shows its lines, and nothing sideways on a phone', { timeout: 60000 }, async () => {
  const runs = 'Two runs at one temperature:\n0.10 M RBr, 0.10 M Nu⁻: 2.0 µM/s\n0.20 M RBr, 0.10 M Nu⁻: 4.0 µM/s\nWhat doubles the rate?';
  const { tab, frame } = await show('exam', { change: ({ lesson }) => (lesson.blocks[0].questions[0].q = runs), size: { width: 390 } });
  try {
    await press(frame);
    assert.equal(await now(frame).locator('.q').innerText(), runs);
    assert.ok(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  } finally {
    await tab.close();
  }
});

test('Mine means the same is there only for what may mean the same: of a number the same one written another way, and never one that is only close or that the test names as a mistake', { timeout: 90000 }, async () => {
  const change = ({ lesson }) => {
    const [, sum, , word] = lesson.blocks[0].questions;
    sum.answer = 1800;
    sum.wrong = [{ answer: 1.79, why: 'That is one too few.' }];
    word.wrong = [{ answer: 'grana', why: 'Those are the sacs.' }];
    word.accept.push('chloroplast matrix');
  };
  for (const [typed, word, may] of [['1.800', 'chlorophyll', [true, true]], ['1790', 'grana', [false, false]], ['1.79', 'the grana', [false, false]], ['-1800', 'xyz', [false, true]], ['-1800', 'chloroplst matrix', [false, true]]]) {
    const { tab, frame } = await show('exam', { change });
    try {
      await press(frame);
      await toStep(frame, 2);
      await now(frame).locator('.answer').fill(typed);
      await toStep(frame, 4);
      await now(frame).locator('.answer').fill(word);
      await toStep(frame, -1);
      await press(frame);
      const is = [];
      for (const n of [2, 4]) {
        await frame.locator('#chips .chip').nth(n).click();
        is.push(await button(frame, 'Mine means the same').isVisible());
      }
      assert.deepEqual(is, may, `${typed}, ${word}`);
      // A slip of spelling has a sentence of the page's own, and is no mistake the test names.
      assert.equal((await now(frame).innerText()).includes('one or two letters away'), word === 'chloroplst matrix', word);
    } finally {
      await tab.close();
    }
  }
});

test('a very large answer and what counts for it are shown with a power of ten, and a slip by a thousand can’t be counted', { timeout: 60000 }, async () => {
  const change = ({ lesson }) => {
    const { questions } = lesson.blocks[0];
    Object.assign(questions[1], { answer: 6.02e23, tolerance: 1e21, wrong: undefined });
    Object.assign(questions[6], { q: 'How many mL are 0.125 L?', answer: 125, tolerance: undefined, unit: 'mL', wrong: undefined });
  };
  const { tab, frame } = await show('exam', { change });
  try {
    await press(frame);
    for (const [n, typed] of [[2, '5 × 10^23'], [7, '0.125']]) {
      await toStep(frame, n);
      await now(frame).locator('.answer').fill(typed);
    }
    await toStep(frame, -1);
    await press(frame);
    await frame.locator('#chips .chip').nth(2).click();
    const text = await now(frame).locator('.comment').innerText();
    assert.match(text, /The answer is 6\.02 × 10²³\.\s+Anything from 6\.01 × 10²³ to 6\.03 × 10²³ counts\./);
    assert.doesNotMatch(await everything(frame), /\de\+\d/);
    await frame.locator('#chips .chip').nth(7).click();
    assert.match(await now(frame).locator('.comment').innerText(), /Not quite\s+The answer is 125 mL\./);
    assert.equal(await button(frame, 'Mine means the same').isVisible(), false);
  } finally {
    await tab.close();
  }
});

test('a more exact number than a rounded answer can be counted, where the solution comes to it', { timeout: 60000 }, async () => {
  const change = ({ lesson }) => Object.assign(lesson.blocks[0].questions[1], { q: 'What mass of salt forms?', solution: ['5.332 × 58.44 = 311.6, so 312 g.'], answer: 312, tolerance: undefined, unit: 'g', wrong: undefined });
  const { tab, frame } = await show('exam', { change });
  try {
    await press(frame);
    await toStep(frame, 2);
    await now(frame).locator('.answer').fill('311.6');
    await toStep(frame, -1);
    await press(frame);
    await frame.locator('#chips .chip').nth(2).click();
    await button(frame, 'Mine means the same').click();
    assert.match(await now(frame).locator('.comment').innerText(), /^Counted as correct\s+The answer is 312 g\./);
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
    const to = now(frame).getByRole('button', { name: 'Teach me Counting with the equation' });
    const box = await to.boundingBox();
    await tab.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
    await until(() => now(frame).locator('.by-topic li').first().locator('.tutor-note').textContent(), (text) => /^Check the chat/.test(text), 'the note');
    assert.deepEqual(seen.messages, [
      `Please teach me “Counting with the equation” in a short lesson of 3 or 4 steps, about 5 minutes (use the teach tool with the same research). I took a test on “Photosynthesis” and got 0 of 1 correct, 1 left open there. Question 2 is “${QUESTIONS[1].q}” I said “1”. The answer is “18”. Question 7 is “${QUESTIONS[6].q}” I left it open. The answer is “7.27 g”. Anything from 7.22 to 7.32 counts. Start from what I got wrong, and end with two new questions on it. Then offer me “How the two stages need each other” the same way.`,
    ]);
    // The results are drawn again only where they change: the keyboard and the note stay.
    await to.focus();
    await frame.locator('#ask-btn').click();
    await frame.locator('#ask-btn').click();
    assert.ok(await now(frame).locator('.by-topic .tutor-note').isVisible());
    await now(frame).getByRole('button', { name: 'Teach me How the two stages need each other' }).click();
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
    assert.match(seen.messages[0], /^I took the test “Photosynthesis”\. My results are 8 of 10 correct\. This is how each topic went\. “Counting with the equation”, 1 of 2 correct\. .* What should I go over first, and why\?$/);
    await press(frame);
    assert.deepEqual(await asks(), ['Why is my answer wrong?', 'Could my answer be right too?', 'Can you explain the idea behind this?', 'Can you ask me another one like this?']);
    await now(frame).locator('.ask-list .btn-row').nth(1).click();
    await until(() => seen.messages.length, (n) => n === 2, 'the message');
    assert.equal(seen.messages[1], `I took the test “Photosynthesis” and am looking at its answers. Question 1 of 10 is “${QUESTIONS[0].q}” I answered “Glucose”, but it wasn’t right. The answer was “ATP”. Could my answer be right too? Check it against the sources and tell me plainly.`);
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
    assert.equal(await card(2).locator('.why-off').innerText(), 'Type one number, like 2.5');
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
    const teach = last.getByRole('button', { name: 'Teach me Where the oxygen comes from' });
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
    await button(frame, 'Go to step 4, What happens at night').click();
    assert.equal(await at(frame), 'step-night');
    assert.match(await now(frame).innerText(), /The sun goes down\. Which of the two runs out first\?/, 'both of its two were missed: on the first');
    // The lesson's last card has a line for it, and more tests come from Claude.
    await toStep(frame, -1);
    assert.equal((await now(frame).locator('.tally').innerText()).replace(/\s+/g, ' '), '9 correct');
    const line = now(frame).locator('.look-again .btn-row');
    assert.equal((await line.innerText()).replace(/\s+/g, ' ').trim(), 'Short test 6 of 8 correct');
    assert.equal(await label(frame), 'Come back tomorrow', 'also where it was missed only there');
    assert.deepEqual(await beside(frame), ['Practise more']);
    assert.deepEqual(seen.messages, []);
    await line.click();
    assert.equal(await at(frame), 'step-results');
    await press(frame);
    await until(() => seen.messages.length, (n) => n === 1, 'the message');
    const from4 = `step 4, “What happens at night”, question 1, on a new case, where I answered “The building of sugar”. Also step 4, “What happens at night”, question 2, on a new case, where I answered “`;
    assert.ok(seen.messages[0].startsWith(`I took a short test at the end of the lesson “The two stages of photosynthesis”. Can you test me on this? Please make it a mock exam of 10 new questions at my level (use the exam tool with the same research, or the practice tool if you don’t have it). Here are my results so far. 6 of 6 questions right first time. 3 of 3 practice problems right first time. 6 of 8 correct in a short test on new cases. Ask again, on new cases, what I missed the first time. That was ${from4}`), seen.messages[0]);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('from the results a press goes to the step on the question whose new case was missed, as it stands answered, and the card says why; the way on goes through those after it', { timeout: 150000 }, async () => {
  const { tab, frame, seen } = await show('lesson');
  const over = () => now(frame).locator('.body .eyebrow').first().evaluate((line) => line.firstChild.data);
  const asked = () => now(frame).locator('.q').innerText();
  const [night, count] = ['night', 'count'].map((id) => given.lesson.args.lesson.blocks.find((b) => b.id === id));
  try {
    await walk(frame);
    await press(frame);
    // The first of night's two is missed, count's second is left open, and its third is right, but not sure.
    for (const q of CASES) {
      if (q.step === 6 && q.turn === 2) await now(frame).locator('.doubt input').check();
      if (!(q.step === 6 && q.turn === 1)) await give(now(frame), q, !(q.step === 4 && q.turn === 0));
      await press(frame);
    }
    await press(frame);
    await button(frame, 'Go to step 4, What happens at night').click();
    assert.equal(await at(frame), 'step-night');
    assert.equal(await asked(), night.questions[0].q);
    assert.equal(await over(), 'Question 1 of 2 · You missed one like this in the short test');
    assert.equal(await now(frame).locator('.opt input:checked').count(), 1, 'as they answered it');
    assert.match(await now(frame).locator('.band').innerText(), /Correct[^]*Only light charges ATP/);
    assert.match(await frame.locator('#next').innerText(), /Skip to\s*5/, 'the way past the rest of the step is there too');
    assert.equal(await label(frame), 'Next question');
    await press(frame);
    assert.equal(await asked(), night.questions[1].q);
    assert.equal(await over(), 'Question 2 of 2 · Put in order');
    assert.match(await now(frame).locator('.band').innerText(), /Correct[^]*Splitting water needs light/);
    assert.equal(await label(frame), 'Continue');
    await press(frame);
    assert.equal(await at(frame), 'step-exam');
    await toStep(frame, -1);
    await now(frame).locator('.look-again .btn-row').click();
    await button(frame, 'Go to step 6, Count with the equation').click();
    assert.equal(await asked(), count.problems[1].q);
    assert.match(await over(), /^Problem 2 of 3 · You left one like this open in the short test$/);
    assert.equal(await now(frame).locator('.answer').inputValue(), count.problems[1].accept[0]);
    assert.equal(await now(frame).locator('.earlier').count(), 1, 'with the problems before it to look up');
    await press(frame);
    assert.equal(await asked(), count.problems[2].q);
    assert.match(await over(), /^Problem 3 of 3 · You weren’t sure of one like this in the short test$/);
    // The step opens there again however it was left; and Ask is on the question it shows.
    await toStep(frame, -1);
    await now(frame).locator('.look-again .btn-row').click();
    await button(frame, 'Go to step 6, Count with the equation').click();
    assert.equal(await asked(), count.problems[1].q);
    const before = seen.messages.length;
    await frame.locator('#ask-btn').click();
    await now(frame).locator('.ask-list .btn-row').first().click();
    await until(() => seen.messages.length, (n) => n === before + 1, 'the message');
    assert.ok(seen.messages.at(-1).includes(`Problem 2 of 3 is “${count.problems[1].q}”`), seen.messages.at(-1));
    // On one page too.
    await toStep(frame, -1);
    await now(frame).locator('.look-again .btn-row').click();
    await frame.locator('#settings-btn').click();
    await frame.locator('#settings label.seg', { hasText: 'Whole' }).click();
    await frame.locator('#settings-btn').click();
    await frame.locator('#step-results').getByRole('button', { name: 'Go to step 4, What happens at night', exact: true }).click();
    assert.equal(await frame.locator('#step-night .q').innerText(), night.questions[0].q);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('with something missed, also once the review has put it right, Come back tomorrow comes first and Practise more is aimed at it; then Test me, whose short test leaves out what the review asked', { timeout: 90000 }, async () => {
  const { tab, frame, seen } = await show('lesson');
  try {
    await walk(frame, [1, 7]); // the first question of step 4, the second problem of step 6
    assert.equal(await label(frame), 'Come back tomorrow');
    assert.deepEqual(await beside(frame), ['Practise more']);
    // The short test is ready too, though the two buttons are for something else first: a row opens it.
    const ready = now(frame).locator('.look-again .btn-row');
    assert.equal((await ready.innerText()).replace(/\s+/g, ' ').trim(), 'Short test 6 questions · about 4 min');
    await ready.click();
    assert.equal(await heading(frame), 'Question 1 of 6');
    await button(frame, 'Back to the lesson').click();
    assert.equal(await at(frame), 'step-recap');
    const missed = 'step 4, “What happens at night”, question 1, where I answered “The CO₂ in the air”. Also step 6, “Count with the equation”, problem 2, where I answered “chlorophyll”';
    const went = '5 of 6 questions right first time. 2 of 3 practice problems right first time. 2 of 2 right in the review';
    // Two quick presses are one.
    const box = await button(frame, 'Practise more').boundingBox();
    await tab.mouse.dblclick(box.x + 20, box.y + box.height / 2);
    await until(() => seen.messages.length, (n) => n === 1, 'the message');
    assert.deepEqual(seen.messages, [`Please give me more practice on The two stages of photosynthesis (use the practice tool). Aim at what I missed the first time. That was ${missed}. Here are my results. ${went}.`]);
    // Ask's first line sends what Test me would.
    await until(() => now(frame).locator('#tutor-note').textContent(), (text) => /^Check the chat/.test(text), 'the first message to be through');
    await frame.locator('#ask-btn').click();
    assert.deepEqual(await now(frame).locator('.ask-list .btn-row').allTextContents(), ['Can you test me on this?', 'What should I learn next?', 'Where is this used in real life?']);
    await now(frame).locator('.ask-list .btn-row').first().click();
    await until(() => seen.messages.length, (n) => n === 2, 'the message');
    assert.equal(seen.messages[1], `I’ve finished the lesson “The two stages of photosynthesis”. Can you test me on this? Please make it a mock exam of 10 new questions at my level (use the exam tool with the same research, or the practice tool if you don’t have it). Here are my results so far. ${went}. Ask again, on new cases, what I missed the first time. That was ${missed}.`);
    // Once the way back is asked for, which here only Claude can see to, the short test stands beside more practice.
    await until(() => now(frame).locator('#tutor-note').textContent(), (text) => /^Check the chat/.test(text), 'the second message to be through');
    await press(frame);
    await until(() => seen.messages.length, (n) => n === 3, 'the message');
    assert.match(seen.messages[2], /^Please remind me on /);
    assert.equal(await label(frame), 'Practise more');
    assert.deepEqual(await beside(frame), ['Test me']);
    assert.equal(await ready.count(), 0, 'its button is there now');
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
    assert.match(await frame.locator('#copy-text').inputValue(), /^I’ve finished the lesson “The two stages of photosynthesis”\. Can you test me on this\? Please make it a mock exam/);
  } finally {
    await tab.close();
  }
});

// The lesson with the two steps that have new cases enough, and programs after them.
const withPrograms = (...programs) => ({ lesson }) => {
  lesson.blocks = lesson.blocks.filter((b) => ['night', 'count'].includes(b.id));
  lesson.blocks.push(...programs.map((b) => ({ type: 'code', title: `Program ${b.id}`, prompt: 'Read it first.', language: 'python', because: 'It counts up.', sources: [1], ...b })));
};
// Its questions, all right, up to the first program.
async function toPrograms(frame) {
  await press(frame);
  for (const b of given.lesson.args.lesson.blocks.filter(({ id }) => ['night', 'count'].includes(id))) {
    for (const q of b.questions ?? b.problems) {
      await give(now(frame), q);
      await press(frame);
      await press(frame);
    }
  }
}
const step = (frame, id) => frame.locator(`#chips [data-step="${id}"]`).click();

test('a program that ends while the short test has the page has its output on its card when the student is back', { timeout: 180000 }, async () => {
  const program = { id: 'slow', task: 'run', code: 'import time\nend = time.time() + 1.5\nwhile time.time() < end:\n    pass\nprint("counted")' };
  const { tab, frame } = await show('lesson', { change: withPrograms(program), python: true });
  try {
    await toPrograms(frame);
    assert.equal(await at(frame), 'step-slow');
    const out = () => frame.locator('#step-slow .code-out').textContent();
    await press(frame); // Run
    await until(out, (text) => text.trim() === 'counted', 'the first run', 90000);
    await button(frame, 'Run again').click();
    await step(frame, 'recap');
    assert.equal(await label(frame), 'Test me');
    await press(frame);
    assert.equal(await at(frame), 'step-question-1');
    await tab.waitForTimeout(6000); // the program is over by now
    await button(frame, 'Back to the lesson').click();
    await step(frame, 'slow');
    assert.equal((await now(frame).locator('.status').textContent()).trim(), '', 'nothing runs any more');
    assert.equal((await out()).trim(), 'counted');
    assert.equal(await now(frame).locator('.busy').count(), 0);
  } finally {
    await tab.close();
  }
});

test('Python that comes while the short test has the page is there for every program of the lesson', { timeout: 180000 }, async () => {
  const programs = ['one', 'two'].map((id) => ({ id, task: 'predict', code: `print(len("${id}"))` }));
  const { tab, frame } = await show('lesson', { caps: {}, change: withPrograms(...programs) });
  try {
    await toPrograms(frame);
    for (const { id } of programs) {
      assert.equal(await at(frame), `step-${id}`);
      await until(() => now(frame).locator('.py-down').isVisible(), Boolean, 'the page to say that Python did not load');
      await now(frame).locator('.code-guess').fill('3');
      await press(frame);
      await until(() => label(frame), (words) => words === 'Continue', 'the way on');
      await press(frame);
    }
    // The review could check them now, and is skipped.
    while ((await at(frame)) !== 'step-recap') await button(frame, 'Skip').click();
    await step(frame, 'one');
    await tab.unroute(PYTHON);
    await servePython(tab);
    await button(frame, 'Try again').click();
    await step(frame, 'recap');
    await button(frame, 'Test me').click();
    assert.equal(await at(frame), 'step-question-1');
    await tab.waitForTimeout(12000); // Python is there by now
    await button(frame, 'Back to the lesson').click();
    for (const { id } of programs) {
      await step(frame, id);
      assert.equal(await now(frame).locator('.py-down').isVisible(), false, `${id}: Python is there`);
    }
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
    await frame.locator('#step-results').getByRole('button', { name: 'Go to step 4, What happens at night' }).click();
    assert.equal(await frame.locator('#steps > .step').count(), 8);
    await until(() => frame.locator('#step-night').evaluate((step) => step.getBoundingClientRect().top), (top) => top >= 0 && top < 200, 'step 4 to be up');
    assert.equal(await frame.locator('#chips [aria-current]').getAttribute('data-step'), 'night');
    assert.equal((await frame.locator('#step-recap .look-again').innerText()).replace(/\s+/g, ' ').trim(), 'Short test 0 of 1 correct, 7 left open');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('Start over, in a short test, clears only that test, and says so; the lesson’s answers stay', { timeout: 90000 }, async () => {
  const { tab, frame } = await show('lesson');
  try {
    await walk(frame);
    await press(frame);
    await give(now(frame), CASES[0]);
    await press(frame);
    const asked = await now(frame).locator('.q').innerText();
    await frame.locator('#settings-btn').click();
    const whole = () => frame.locator('label.seg:has([value="whole"])').innerText();
    assert.equal(await whole(), 'Whole test');
    await frame.getByRole('button', { name: 'Start over' }).click();
    assert.equal(await frame.locator('#restart p').innerText(), 'Clear this short test? The lesson’s answers stay.');
    await frame.getByRole('button', { name: 'Clear and start again' }).click();
    assert.equal(await at(frame), 'step-question-1');
    assert.equal(await frame.locator('#chips .disc').count(), 0);
    assert.equal(await now(frame).locator(':checked').count(), 0);
    await press(frame);
    assert.equal(await now(frame).locator('.q').innerText(), asked, 'the same questions');
    await toStep(frame, 0);
    await button(frame, 'Back to the lesson').click();
    assert.equal((await now(frame).locator('.tally').innerText()).replace(/\s+/g, ' '), '9 correct');
    assert.equal(await aside(frame), '8 questions · about 5 min');
    // There, Start over is for the lesson again.
    await frame.locator('#settings-btn').click();
    assert.equal(await whole(), 'Whole lesson');
    await frame.getByRole('button', { name: 'Start over' }).click();
    assert.equal(await frame.locator('#restart p').innerText(), 'Clear your answers and start again?');
    await frame.getByRole('button', { name: 'Clear and start again' }).click();
    assert.equal(await at(frame), 'step-goal');
    assert.equal(await frame.locator('#chips .disc').count(), 0);
  } finally {
    await tab.close();
  }
});

test('a set of practice problems, all right, is to come back to in three days, and then has Test me beside Practise more, from Claude; a lesson on a skill has none', { timeout: 60000 }, async () => {
  const set = await show('practice');
  try {
    const { frame, seen } = set;
    await press(frame);
    for (const q of given.practice.args.problems) {
      await give(now(frame), q);
      await press(frame);
      await press(frame);
    }
    assert.equal(await label(frame), 'Come back in 3 days');
    assert.deepEqual(await beside(frame), ['Practise more']);
    await press(frame);
    await until(() => now(frame).locator('.ways').textContent(), (text) => /Check the chat/.test(text), 'the message to be through');
    assert.equal(await label(frame), 'Practise more');
    assert.deepEqual(await beside(frame), ['Test me']);
    await button(frame, 'Test me').click();
    await until(() => seen.messages.length, (n) => n === 2, 'the message');
    assert.match(seen.messages[1], /^I’ve finished the practice set “Photosynthesis”\. Can you test me on this\?/);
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
  const exam = await alone('exam');
  try {
    const { page, text } = exam;
    await primary(page).click();
    await give(now(page), QUESTIONS[0], false);
    await page.locator('#chips .chip').last().click();
    await primary(page).click();
    await now(page).getByRole('button', { name: 'Teach me What goes into' }).click();
    assert.match(await text(), /^Please teach me “What goes into each stage, and what comes out” in a short lesson of 3 or 4 steps, about 5 minutes\. I took a test on “Photosynthesis”/);
  } finally {
    await exam.close();
  }
  const lesson = await alone('lesson');
  try {
    const { page, text } = lesson;
    await page.locator('#chips .chip').last().click();
    await page.locator('#ask-btn').click();
    await now(page).locator('.ask-list .btn-row').first().click();
    assert.match(await text(), /Can you test me on this\? Please make it a mock exam of 10 new questions at my level, one at a time, and mark them all at the end\./);
  } finally {
    await lesson.close();
  }
});

// ---- What the browser keeps --------------------------------------------------------------------------------------------

const KEPT = 'learn-tests';
const keptIn = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEPT);

test('a test is as it was when the page loads again: the answers, the doubts, the open card, and once it is handed in how it went; Start over ends that', { timeout: 90000 }, async () => {
  const { page, again, errors, close } = await alone('exam', { change: (lesson) => (lesson.blocks[0].questions[1].answer = 1800) });
  try {
    assert.equal(await keptIn(page), null, 'nothing is kept of a test nobody has begun');
    await press(page);
    await take(page, QUESTIONS.slice(0, 5), (i) => [false, true, null, 'unsure', false][i]);
    const order = await page.locator('#step-question-5 .item').allTextContents();
    await button(page, 'Back').click();
    const before = await rail(page);
    await again();
    assert.equal(await at(page), 'step-question-5');
    assert.deepEqual(await rail(page), before);
    assert.deepEqual(await now(page).locator('.item').allTextContents(), order);
    await button(page, 'Back').click();
    assert.equal(await now(page).locator('.answer').inputValue(), 'stroma');
    assert.equal(await now(page).getByLabel('Not sure').isChecked(), true);
    await toStep(page, 2);
    assert.equal(await now(page).locator('.answer').inputValue(), '18');
    await button(page, 'Back').click();
    assert.equal(await now(page).locator('.opt:has(:checked) > span:nth-of-type(2)').textContent(), 'Glucose');
    // Not a word of the test is in what is kept, nor anything about it on the page.
    assert.doesNotMatch(JSON.stringify(await keptIn(page)), /Glucose|Photosynthesis|equation/);
    assert.doesNotMatch(await everything(page), /\b(?:saved|remembered|stored) (?:in|on) (?:this|your) (?:browser|device|computer)/i);
    // An answer given back is marked like any other; one changed counts as it is now.
    await toStep(page, 2);
    await now(page).locator('.answer').fill('1.800');
    await toStep(page, -1);
    await press(page);
    await page.locator('#chips .chip').nth(2).click();
    await button(page, 'Mine means the same').click();
    await toStep(page, -1);
    const how = await results(page);
    assert.equal(how.score, '1 of 4 correct · 1 counted by you · 6 left open · 1 not sure');
    await again();
    assert.equal(await at(page), 'step-results');
    assert.deepEqual(await results(page), how);
    await page.locator('#chips .chip').nth(2).click();
    assert.match(await now(page).locator('.comment').innerText(), /^Counted as correct\s+The answer is 1800\./);
    // Their word counts only where they could give it: not for another number, whatever the browser holds.
    await page.evaluate((key) => localStorage.setItem(key, localStorage.getItem(key).replace('"1.800"', '"1"')), KEPT);
    await again();
    await toStep(page, -1);
    assert.equal((await results(page)).score, '1 of 4 correct · 6 left open · 1 not sure');
    await page.locator('#settings-btn').click();
    await page.getByRole('button', { name: 'Start over' }).click();
    await page.getByRole('button', { name: 'Clear and start again' }).click();
    assert.equal(await at(page), 'step-goal');
    assert.equal(await keptIn(page), null);
    await again();
    assert.equal(await at(page), 'step-goal');
    assert.equal(await page.locator('#chips .disc').count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test('the same test in two tabs: one that changed nothing writes nothing, each keeps what the other gave, and one handed in stays', { timeout: 120000 }, async () => {
  const { page: a, again, tab, errors, close } = await alone('exam');
  const kept = async () => (await keptIn(a))?.[0];
  const has = async () => (await kept()).answers.flatMap((v, i) => (v === null ? [] : [i + 1]));
  try {
    await press(a);
    await take(a, QUESTIONS.slice(0, 2), () => true);
    const before = JSON.stringify(await kept());
    const b = await tab();
    assert.equal(await at(b.page), 'step-question-3', 'the second opens where the first is');
    for (const n of [1, 2, 5]) await toStep(b.page, n);
    assert.equal(JSON.stringify(await kept()), before, 'opening it and going through it writes nothing');
    // The first goes on.
    await give(now(a), QUESTIONS[2]);
    assert.deepEqual(await has(), [1, 2, 3]);
    // It answers one of its own: both stay.
    await give(now(b.page), QUESTIONS[4]);
    assert.deepEqual(await has(), [1, 2, 3, 5]);
    await toStep(a, 4);
    await give(now(a), QUESTIONS[3]);
    assert.deepEqual(await has(), [1, 2, 3, 4, 5]);
    // The first is handed in. The second goes on, and starts over nothing.
    await toStep(a, -1);
    await press(a);
    const done = JSON.stringify(await kept());
    assert.equal((await kept()).done, true);
    await toStep(b.page, 7);
    await give(now(b.page), QUESTIONS[6]);
    assert.equal(JSON.stringify(await kept()), done);
    await again();
    assert.equal(await at(a), 'step-results');
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test('opened again on an answer, a test takes Mine means the same and Undo there, and the results are right when they come', { timeout: 60000 }, async () => {
  const { page, again, errors, close } = await alone('exam');
  try {
    await press(page);
    await take(page, QUESTIONS, (i) => i !== 3);
    await press(page); // Hand in
    await press(page); // See the answer
    // The browser is at that answer, as it is where a word of their own was the last thing kept.
    await page.evaluate((key) => localStorage.setItem(key, localStorage.getItem(key).replace(/"at":\d+/, '"at":4')), KEPT);
    await again();
    assert.equal(await at(page), 'step-question-4');
    await button(page, 'Mine means the same').click();
    assert.equal((await keptIn(page))[0].counted[3], true);
    assert.match(await page.locator('#chips .chip').nth(4).evaluate((chip) => chip.querySelector('.disc').className), /right/);
    await button(page, 'Undo').click();
    assert.equal((await keptIn(page))[0].counted[3], false);
    await button(page, 'Mine means the same').click();
    await toStep(page, -1);
    assert.equal((await results(page)).score, '9 of 10 correct · 1 counted by you');
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test('started over in one tab, a test’s new answers stay, whatever is counted in the other, where the old one is handed in', { timeout: 60000 }, async () => {
  const { page: a, tab, errors, close } = await alone('exam');
  try {
    await press(a);
    await take(a, QUESTIONS, (i) => i !== 3);
    await press(a);
    await press(a); // See the answer
    const b = await tab();
    await b.page.locator('#settings-btn').click();
    await b.page.getByRole('button', { name: 'Start over' }).click();
    await b.page.getByRole('button', { name: 'Clear and start again' }).click();
    await button(a, 'Mine means the same').click();
    assert.equal(await keptIn(a), null, 'the old one doesn’t come back');
    await press(b.page);
    await give(now(b.page), QUESTIONS[0]);
    const before = JSON.stringify(await keptIn(a));
    await button(a, 'Undo').click();
    assert.equal(JSON.stringify(await keptIn(a)), before);
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test('Start, in a second tab opened before the first had an answer, wipes none of them', { timeout: 60000 }, async () => {
  const { page: a, tab, close } = await alone('exam');
  try {
    const b = await tab();
    await press(a);
    await take(a, QUESTIONS.slice(0, 2), () => true);
    const before = await keptIn(a);
    await press(b.page);
    await toStep(b.page, 4);
    assert.deepEqual(await keptIn(a), before);
  } finally {
    await close();
  }
});

test('the whole test on one page is kept too', { timeout: 60000 }, async () => {
  const { page, again, errors, close } = await alone('exam');
  try {
    await page.locator('#settings-btn').click();
    await page.locator('label.seg', { hasText: 'Whole test' }).click();
    await page.locator('#settings-done').click();
    const box = page.locator('#step-question-2 .answer');
    await box.fill('18');
    await until(() => keptIn(page), Boolean, 'it to be kept');
    await again();
    assert.equal(await box.inputValue(), '18');
    assert.equal(await page.locator('.step:visible').count(), 12);
    await page.locator('#step-results [data-primary]').click();
    await again();
    assert.match(await page.locator('#step-results .score').innerText(), /^1\sof\s1\scorrect/);
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test('what is kept is for that test only, and of the last five', { timeout: 120000 }, async () => {
  const { lesson } = given.exam.result.structuredContent;
  const more = Array.from({ length: 5 }, (_, k) => ({ ...lesson, topic: `Photosynthesis ${k + 2}` }));
  const { page, goTo, close } = await alone('exam', { more });
  try {
    for (let k = 0; k < 6; k++) {
      await goTo(k);
      assert.equal(await at(page), 'step-goal', `test ${k + 1} starts afresh`);
      await press(page);
      await give(now(page), QUESTIONS[0]);
      await until(async () => (await keptIn(page))?.length, (n) => n === Math.min(5, k + 1), 'it to be kept');
    }
    await goTo(1);
    assert.equal(await at(page), 'step-question-1', 'the second is still there');
    await goTo(0);
    assert.equal(await at(page), 'step-goal', 'the first is not');
  } finally {
    await close();
  }
});

test('what is kept but broken, cut short or of another form opens the test afresh, with no error', { timeout: 120000 }, async () => {
  const { page, again, errors, close } = await alone('exam');
  try {
    await press(page);
    await take(page, QUESTIONS, (i) => i !== 1);
    await press(page);
    const [whole] = await keptIn(page);
    const without = (key) => Object.fromEntries(Object.entries(whole).filter(([k]) => k !== key));
    const answer = (i, v) => ({ ...whole, answers: whole.answers.with(i, v) });
    const cases = {
      'not JSON': '{"a":',
      'no list': '{}',
      'another form': { ...whole, form: 0 },
      'no form': without('form'),
      'an answer short': { ...whole, answers: whole.answers.slice(1) },
      'no answers': without('answers'),
      'no doubts': without('unsure'),
      'a card there is not': { ...whole, at: 12 },
      'an option there is not': answer(0, 4),
      'a number in words': answer(1, 'a few'),
      'an order with one item twice': answer(4, [0, 0, 1, 2]),
      'a word that is none': answer(3, 7),
      'a choice counted as right': { ...whole, counted: whole.counted.with(0, true) },
      'handed in with nothing answered': { ...whole, answers: whole.answers.map(() => null) },
    };
    const put = (value) => page.evaluate(([key, text]) => localStorage.setItem(key, text), [KEPT, typeof value === 'string' ? value : JSON.stringify([value])]);
    for (const [what, value] of Object.entries(cases)) {
      await put(value);
      await again();
      assert.equal(await at(page), 'step-goal', what);
      assert.equal(await page.locator('#chips .disc').count(), 0, what);
    }
    // Whole, it is taken.
    await put(whole);
    await again();
    assert.equal(await at(page), 'step-results');
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test('with no storage, or none left, a test goes the same', { timeout: 60000 }, async () => {
  // The frame of the stand-in chat has none: to ask for it is an error.
  const { tab, frame, bridge, seen } = await show('exam');
  try {
    assert.equal(await frame.evaluate(() => { try { return typeof localStorage; } catch (err) { return err.name; } }), 'SecurityError');
    await press(frame);
    await take(frame, QUESTIONS, (i) => i > 0);
    await press(frame);
    assert.equal((await results(frame)).score, '9 of 10 correct');
    await bridge.sendToolResult(given.exam.result);
    await until(() => at(frame), (id) => id === 'step-goal', 'the same test, sent again');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
  const { page, again, errors, close } = await alone('exam');
  try {
    await page.evaluate(() => (Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }));
    await press(page);
    await give(now(page), QUESTIONS[0]);
    await press(page);
    assert.equal(await at(page), 'step-question-2');
    await again();
    assert.equal(await at(page), 'step-goal');
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

// ---- Everyone, everywhere ----------------------------------------------------------------------------------------------

test('a test that comes while another is on the page takes its place, and has none of its answers; a lesson after it has Ask again', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await show('exam');
  try {
    await press(frame);
    await take(frame, QUESTIONS.slice(0, 3), () => 'unsure');
    const other = structuredClone(given.exam);
    other.result.structuredContent.lesson.topic = 'Leaves';
    other.result.structuredContent.lesson.blocks[0].questions.reverse();
    await bridge.sendToolInput({ arguments: { ...other.args, title: 'Leaves' } });
    await bridge.sendToolResult(other.result);
    await until(() => frame.locator('#title').textContent(), (text) => text === 'Leaves', 'the second test');
    assert.equal(await at(frame), 'step-goal');
    assert.equal(await frame.locator('#chips .disc').count(), 0);
    await press(frame);
    assert.equal(await now(frame).locator('.q').innerText(), QUESTIONS[9].q);
    assert.equal(await now(frame).locator('.answer').inputValue(), '');
    assert.equal(told(seen).answered, '0 of 10');
    await bridge.sendToolInput({ arguments: given.lesson.args });
    await bridge.sendToolResult(given.lesson.result);
    await until(() => frame.locator('#title').textContent(), (text) => text.startsWith('The two stages'), 'the lesson');
    assert.ok(await frame.locator('#ask-btn').isVisible());
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('where the chat takes no message, Teach me gives its text to copy', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await show('exam', { caps: {} });
  try {
    await press(frame);
    await take(frame, QUESTIONS, (i) => i !== 1);
    await press(frame);
    await now(frame).getByRole('button', { name: 'Teach me Counting with the equation' }).click();
    assert.ok(await now(frame).locator('.by-topic li').first().locator('#copy-text').isVisible(), 'under its row');
    assert.match(await frame.locator('#copy-text').inputValue(), /^Please teach me “Counting with the equation” in a short lesson of 3 or 4 steps.* and end with two new questions on it\.$/);
    assert.deepEqual(seen.messages, []);
  } finally {
    await tab.close();
  }
});

test('the main button names the topic to be taught where the name fits on its line; the foot says what more practice is on only where that takes no line more', { timeout: 90000 }, async () => {
  for (const [width, words] of [[1000, 'Teach me “Where the oxygen comes from”'], [390, 'Teach me the first topic']]) {
    const { tab, frame } = await show('exam', { size: { width, touch: width < 600 } });
    try {
      await press(frame);
      await take(frame, QUESTIONS, (i) => i !== 2);
      await press(frame);
      await press(frame);
      await press(frame);
      assert.equal(await label(frame), words, `${width}px`);
      const { height } = await primary(frame).boundingBox();
      assert.ok(height < 60, `on one line at ${width}px: ${height}px high`);
      // As the frame changes, so does what fits.
      await setWidth(tab, frame, width === 390 ? 1000 : 390);
      await until(() => label(frame), (text) => text === (width === 390 ? 'Teach me “Where the oxygen comes from”' : 'Teach me the first topic'), 'the other label');
    } finally {
      await tab.close();
    }
  }
  for (const width of [1000, 390]) {
    const { tab, frame } = await show('lesson', { size: { width, touch: width < 600 } });
    try {
      await walk(frame, [1]);
      assert.equal(await label(frame), 'Come back tomorrow');
      await press(frame);
      await until(() => now(frame).locator('.ways').textContent(), (text) => /Check the chat|Claude answers/.test(text), 'the message to be through');
      assert.equal(await label(frame), 'Practise more');
      assert.equal(await now(frame).locator('.why-off').isVisible(), width > 600);
      if (width > 600) assert.equal(await aside(frame), 'On what you missed');
      const tops = await now(frame).locator('.acts .btn:visible').evaluateAll((all) => all.map((b) => Math.round(b.getBoundingClientRect().top)));
      assert.equal(new Set(tops).size, 1, `one row of buttons at ${width}px`);
    } finally {
      await tab.close();
    }
  }
});

test('a question left open has the same empty ring in the steps, in the results and on its card, and a screen reader hears all of how a topic went', { timeout: 60000 }, async () => {
  const { tab, frame } = await show('exam');
  try {
    await press(frame);
    await take(frame, QUESTIONS, (i) => ({ 5: 'unsure', 8: null })[i] !== undefined ? ({ 5: 'unsure' })[i] ?? null : true);
    await press(frame);
    const ring = (part) => part.evaluate((x) => { const s = getComputedStyle(x); return [x.childElementCount, s.width, s.height, s.backgroundColor, s.borderTopColor].join(' '); });
    const row = now(frame).locator('.by-topic li').first();
    const inResults = await ring(row.locator('.marks .slot'));
    assert.equal(await ring(frame.locator('#chips .chip').nth(9).locator('.disc')), inResults);
    assert.equal(await row.locator('.caption .sr-only').textContent(), '2 of 2 correct, 1 left open, 1 not sure');
    assert.equal(await row.locator('.caption > [aria-hidden]:not(.marks)').textContent(), '2\u00a0of\u00a02\u00a0correct, 1\u00a0left\u00a0open');
    await frame.locator('#chips .chip').nth(9).click();
    assert.equal(await ring(now(frame).locator('.band-h .disc')), inResults);
  } finally {
    await tab.close();
  }
});

test('a lesson and its short test by the keyboard alone', { timeout: 120000 }, async () => {
  const { tab, frame, seen } = await show('lesson');
  try {
    await walk(frame);
    const key = async (k) => (await steady(frame), tab.keyboard.press(k));
    await now(frame).locator('h2').focus();
    await key('Enter');
    assert.equal(await at(frame), 'step-question-1');
    await key('a');
    await key('Enter');
    assert.equal(await at(frame), 'step-question-2');
    for (let k = 2; k <= 8; k++) await key('Alt+ArrowRight');
    assert.equal(await at(frame), 'step-results');
    await key('Enter');
    assert.equal(await heading(frame), 'Results');
    // From the heading to the first row's button: to its step.
    await now(frame).locator('h2').focus();
    await key('Tab');
    const words = await frame.evaluate(() => document.activeElement.getAttribute('aria-label'));
    const [, step] = words.match(/^Go to step (\d), /);
    await key('Enter');
    assert.match(await now(frame).locator('h2').innerText(), new RegExp(`^${step}\\b`));
    assert.equal(await now(frame).evaluate((card) => card.contains(document.activeElement)), true, 'the keyboard is on that step');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// Each card of a test, one after the other: see(name) on each.
async function everyCard(frame, see) {
  await see('the first card');
  await press(frame);
  for (const [i, q] of QUESTIONS.entries()) {
    const how = [false, true, 'unsure', false, false, true, null, true, null, true][i];
    if (how !== null) await give(now(frame), q, Boolean(how));
    if (how === 'unsure') await now(frame).getByLabel('Not sure').check();
    await see(`question ${i + 1}`);
    await press(frame);
  }
  await see('the last card');
  await press(frame);
  await see('the results');
  for (let k = 1; ; k++) {
    await press(frame);
    if ((await at(frame)) === 'step-results') break;
    await see(`answer ${k}`);
  }
}

test('every word of a test stands out from what is behind it, light and dark, in each look', { timeout: 180000 }, async () => {
  for (const theme of ['light', 'dark']) {
    for (const look of ['Claude', 'Paper', 'Bold']) {
      const { tab, frame } = await show('exam', { context: { ...FULL, ...claude(theme) } });
      try {
        await paintChat(tab, theme);
        await frame.locator('#settings-btn').click();
        await frame.locator('#settings label.seg', { hasText: look }).first().click();
        await frame.locator('#settings-done').click();
        await everyCard(frame, async (name) => {
          const { low, texts } = await lowContrast(frame, '#cards, #ol-box', CHATS[theme]);
          assert.ok(texts > 3, `${name}: ${texts} texts`);
          assert.deepEqual(low, [], `${name}, ${theme}, ${look}`);
        });
      } finally {
        await tab.close();
      }
    }
  }
});

test('with the text twice as large, and on a narrow phone with the largest of the page’s own sizes, nothing of a test is cut or goes past the side', { timeout: 180000 }, async () => {
  for (const [width, larger] of [[640, false], [320, true]]) { // 640px: a window of 1280 at 200%
    const { tab, frame } = await show('exam', { size: { width, touch: width < 600 } });
    try {
      if (larger) {
        await frame.locator('#settings-btn').click();
        await frame.locator('#settings label.seg', { hasText: 'Larger' }).click();
        await frame.locator('#settings-done').click();
      }
      await everyCard(frame, async (name) => {
        await steady(frame);
        const out = await now(frame).evaluate((card) => {
          const { left, right } = card.querySelector('.cell').getBoundingClientRect();
          return [document.documentElement.scrollWidth > innerWidth && 'the page is wider than the view', ...[...card.querySelectorAll('.cell *')].filter((x) => x.checkVisibility() && !x.closest('.sr-only') && x.getClientRects().length).filter((x) => { const r = x.getBoundingClientRect(); return r.width && (r.left < left - 1 || r.right > right + 1 || (/^(?:BUTTON|LABEL|P|LI)$/.test(x.tagName) && x.scrollWidth > x.clientWidth + 1)); }).map((x) => `${x.tagName}.${x.className} ${x.textContent.slice(0, 30)}`)].filter(Boolean);
        });
        assert.deepEqual(out, [], `${name} at ${width}px`);
      });
    } finally {
      await tab.close();
    }
  }
});

test('a test in a right-to-left script reads from the right on every card', { timeout: 60000 }, async () => {
  const change = ({ lesson }) => {
    lesson.topic = 'البناء الضوئي';
    const [b] = lesson.blocks;
    b.level = 'السنة الأولى';
    b.topics = [{ name: 'أين يأتي الأكسجين', sources: [5] }, { name: 'أجزاء البلاستيدة', sources: [5] }];
    b.questions = [
      { topic: b.topics[0].name, kind: 'choice', q: 'من أين يأتي الأكسجين الذي تطلقه النبتة؟', because: 'الضوء يشق الماء، والأكسجين الذي فيه يخرج غازا.', options: ['من الماء', 'من ثاني أكسيد الكربون', 'من السكر'], answer: 0, why: [null, 'هذا يدخل في السكر.', 'السكر يبقى في النبتة.'] },
      { topic: b.topics[1].name, kind: 'text', q: 'ما اسم السائل داخل البلاستيدة؟', solution: ['في البلاستيدة أكياس صغيرة وسائل حولها.', 'هذا السائل هو السدى.'], accept: ['السدى'] },
      { topic: b.topics[1].name, kind: 'text', q: 'ما اسم الصبغة الخضراء؟', solution: ['الأخضر لونها.', 'هي الكلوروفيل.'], accept: ['الكلوروفيل'] },
      { topic: b.topics[0].name, kind: 'number', q: 'كم جزيء ماء يلزم لجزيء أكسجين واحد؟', solution: ['في الأكسجين ذرتان.', 'في الماء ذرة واحدة، فيلزم 2.'], answer: 2 },
    ];
  };
  for (const width of [1000, 390]) {
    const { tab, frame, seen } = await show('exam', { change, size: { width, touch: width < 600 } });
    try {
      // The texts that start at the wrong side of their box.
      const wrong = () =>
        now(frame).evaluate((card) =>
          [...card.querySelectorAll('.q, .opt > span:nth-of-type(2), .comment p, .comment li, .by-topic .t, h2 .words, .eyebrow')]
            .filter((x) => x.checkVisibility() && /^[^A-Za-z]*\p{Script=Arabic}/u.test(x.textContent))
            .filter((x) => getComputedStyle(x).direction !== 'rtl' && getComputedStyle(x).unicodeBidi !== 'plaintext')
            .map((x) => `${x.className || x.tagName}: ${x.textContent}`),
        );
      const fine = async (name) => {
        assert.deepEqual(await wrong(), [], name);
        assert.equal(await frame.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, name);
      };
      await fine('the first card');
      await press(frame);
      await fine('a choice');
      await now(frame).locator('.opt').first().click();
      await press(frame);
      await now(frame).locator('.answer').fill('الماء');
      await fine('a word');
      await press(frame);
      await now(frame).locator('.answer').fill('٢');
      await fine('a number');
      await toStep(frame, -1);
      await press(frame);
      await fine('the results');
      await press(frame);
      await fine('an answer');
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});
