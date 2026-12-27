// npm run test:host
//
// The lesson in a stand-in MCP Apps host (see harness.js): the bridge, the head and the steps down the side, the review,
// the recap, the chat look and the screens for lessons that can't be shown. Other page-tests/host-*.js files cover one
// feature each.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, load, openHost, msg, until, now, primary, label, press, opened, shoot, at, went, said, HOST, FRAME, PIXEL, toQuestions, onward, back, hostColours, checkAs } from './harness.js';

useHost();

test('the quicksort lesson arrives through the bridge, grows one step at a time, and talks back to the host', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ openLinks: {}, message: { text: {} }, updateModelContext: { text: {} } });
  try {
    assert.equal(await msg(frame), 'Writing your lesson');
    const { args, result } = results.quicksort;
    const blocks = result.structuredContent.lesson.blocks;
    const n = blocks.length;
    await bridge.sendToolInput({ arguments: args });
    await until(() => msg(frame), (m) => /Getting photos and sources/.test(m), 'the fetching message');

    await bridge.sendToolResult(result);
    await opened(frame);
    const shown = await frame.evaluate(() => ({
      title: document.getElementById('title').textContent,
      steps: [...document.querySelectorAll('#steps > .step')].map((s) => [s.id, s.dataset.state]),
    }));
    assert.equal(shown.title, result.structuredContent.lesson.topic);
    assert.deepEqual(shown.steps, [['step-goal', 'now'], ...blocks.map((b) => [`step-${b.id}`, 'future']), ['step-recap', 'future']], 'the goal first, the rest waiting, the recap last');
    assert.equal(await now(frame).locator('.cell-h .eyebrow').textContent(), 'Goal');
    assert.equal(await now(frame).locator('[data-primary]').count(), 1, 'one primary in the open cell');

    // It opens on the goal, with the steps folded under it, and the tools and the steps down the side where they stay; a
    // second button goes to the questions.
    assert.equal(await now(frame).locator('#goal-title').textContent(), result.structuredContent.lesson.goal);
    assert.equal(await now(frame).locator('.plan li').count(), n);
    assert.equal(await label(frame), 'Start');
    const stay = () => Promise.all(['#bar', '#chips'].map((part) => frame.locator(part).boundingBox()));
    const places = await stay();
    assert.ok(places.every(Boolean), 'the tools and the steps on the opening card');
    assert.equal(await now(frame).getByRole('button', { name: 'Test me first' }).count(), 1);
    await press(frame);
    assert.deepEqual(await stay(), places, 'and once started, in the same places');
    assert.equal(await at(frame), `step-${blocks[0].id}`);
    assert.equal(await said(frame), `Step 1 of ${n}, ${blocks[0].title}`, 'where you are, said aloud');

    // Continue opens the next step, and the list of steps says how the last one went.
    await press(frame);
    assert.equal(await at(frame), `step-${blocks[1].id}`);
    assert.equal(await frame.locator(`#step-${blocks[0].id}`).getAttribute('data-state'), 'done');
    assert.match(await went(frame, `step-${blocks[0].id}`), /read/);
    assert.equal(await said(frame), `Step 2 of ${n}, ${blocks[1].title}`);
    await until(() => seen.context, (c) => c.some((t) => /"step":"2 of/.test(t)), 'the step in the context');
    assert.ok((await now(frame).locator('.bars > *').count()) >= 3, 'the algorithm draws its bars');
    // Enter presses the card's main button: here the run's own next move. The step can be left at any move.
    await frame.locator('body').click({ position: { x: 5, y: 5 } });
    await frame.locator('body').press('Enter');
    assert.match(await now(frame).locator('.algo-controls .count').textContent(), /^Move 1 of /, 'Enter pressed Next move');
    await onward(frame);
    assert.equal(await at(frame), `step-${blocks[2].id}`);

    // One step shows at a time (Claude clips a view that keeps growing): the steps done are out of sight, and the
    // steps down the side say how each went.
    assert.ok(await frame.locator(`#step-${blocks[0].id}`).isHidden(), 'only the open step shows');
    assert.match(await frame.locator('.chip').nth(1).getAttribute('aria-label'), /, read$/);
    assert.equal(await frame.locator('.chip').nth(1).locator('.disc.done').count(), 1);

    // The quiz, which comes before the table that answers it: Check waits for a pick, then the answer reaches the
    // model's context.
    assert.equal(await at(frame), 'step-check');
    assert.equal(await primary(frame).getAttribute('aria-disabled'), 'true', 'no Check before a guess');
    assert.equal(await now(frame).locator('.why-off').textContent(), 'Make a prediction first');
    const q = blocks.find((b) => b.type === 'quiz').questions[0];
    assert.equal(await now(frame).locator('.sure').count(), 0, 'nor How sure');
    // With an answer picked, the first check asks how sure: Think so is picked already, and Enter presses Check.
    await now(frame).locator('.opt').nth(q.answer).click();
    assert.deepEqual(await now(frame).locator('.sure .seg').allTextContents(), ['Not sure', 'Think so', 'Sure']);
    assert.equal(await now(frame).locator('.sure .seg:has(:checked)').textContent(), 'Think so');
    assert.equal(await primary(frame).getAttribute('aria-disabled'), null);
    assert.equal(await label(frame), 'Check');
    assert.ok(await primary(frame).locator('.kbd').isVisible(), 'the main button, which Enter presses, shows ↵');
    await press(frame);
    const told = await until(() => seen.context, (c) => c.some((t) => /"type":"quiz"/.test(t)), 'the quiz context update');
    assert.match(told.at(-1), /"right":true/);
    assert.match(told.at(-1), /"sure":"think so"/);
    assert.match(await now(frame).locator('.band').textContent(), /^Correct/);
    assert.equal(await now(frame).locator('.opt.right .key .disc.right').count(), 1, 'a tick on the right answer');
    assert.equal(await label(frame), 'Continue');

    // The table that answers it, then practice: 15 comparisons for the sorted input, then the second problem in words.
    await press(frame);
    assert.equal(await at(frame), `step-${blocks[3].id}`);
    await frame.locator('body').click({ position: { x: 5, y: 5 } });
    await frame.locator('body').press('Enter');
    assert.equal(await at(frame), 'step-practice', 'Enter pressed Continue');
    const practice = blocks.find((b) => b.type === 'practice');
    await now(frame).locator('.answer').fill('15');
    await press(frame);
    await until(() => now(frame).locator('.band').textContent(), (t) => /^Correct/.test(t), 'practice marked right');
    assert.equal(await label(frame), 'Next problem');
    await press(frame);
    await now(frame).locator('.answer').fill(practice.problems[1].accept[0]);
    await press(frame);
    await until(() => now(frame).locator('.band').textContent(), (t) => /^Correct/.test(t), 'the second problem marked right');

    // Ask opens its list of questions, and the first posts a request about this problem (host-ask.js covers the list,
    // host-tutor.js every kind of step).
    await frame.locator('#ask-btn').click();
    assert.deepEqual(seen.messages, [], 'the list first: nothing is sent yet');
    await now(frame).locator('.ask-list button').first().click();
    await until(() => seen.messages, (m) => m.length === 1, 'the tutor message');
    assert.ok(seen.messages[0].startsWith(`I’m on step ${blocks.indexOf(practice) + 1} of ${n}, “${practice.title}”, in the lesson “${result.structuredContent.lesson.topic}”. Problem 2 of ${practice.problems.length} is “${practice.problems[1].q}”`), seen.messages[0]);
    const note = now(frame).locator('#tutor-note');
    await until(async () => (await note.isVisible()) && (await note.textContent()), (t) => /^Check the chat/.test(t), 'the note by Ask, in sight');

    // "More problems" posts too.
    await now(frame).getByRole('button', { name: /More problems/ }).click();
    await until(() => seen.messages, (m) => m.length === 2, 'the more-problems message');
    assert.match(seen.messages[1], /practice tool/);
    await until(() => now(frame).locator('.acts:has-text("More problems") + #tutor #tutor-note').allTextContents(), ([t]) => /^Check the chat/.test(t ?? ''), 'what became of it, right under its button');

    // Source links go through the host, not a new window.
    const cited = result.structuredContent.brief.sources.find((s) => s.id === practice.sources[0]);
    await now(frame).locator('.cites a').first().click();
    await until(() => seen.links, (l) => l.length === 1, 'the open-link request');
    assert.equal(seen.links[0], cited.url);
    assert.equal(tab.context().pages().length, 1, 'no popup opened');

    // A failed call, then a cancelled one, replace the lesson with a plain screen and tell the host. What the tool
    // said is folded under Details: the model has it already.
    const heading = () => frame.locator('#msg-title').textContent();
    await bridge.sendToolResult({ isError: true, content: [{ type: 'text', text: 'Lesson refused. Fix these: x.' }] });
    await until(heading, (t) => t === 'The lesson isn’t ready', 'the failure screen');
    assert.match(await msg(frame), /^Claude was told what went wrong/);
    assert.equal(await frame.locator('#msg-detail').textContent(), 'Lesson refused. Fix these: x.');
    assert.ok(await frame.locator('#msg-detail').isHidden(), 'folded');
    assert.equal(await frame.locator('#steps > .step').count(), 0);
    await until(() => seen.context, (c) => c.at(-1) === 'No lesson is shown.', 'the cleared context');
    await bridge.sendToolCancelled({ reason: 'stopped' });
    await until(heading, (t) => t === 'The lesson was stopped', 'the cancelled screen');
    assert.equal(await frame.locator('#msg-detail').textContent(), 'Cancelled. Stopped');

    assert.deepEqual(seen.errors, []);
    assert.deepEqual(seen.violations, []);
    assert.deepEqual(seen.requests.filter((u) => u !== HOST && u !== FRAME), [], 'the lesson fetches nothing on its own');
  } finally {
    await tab.close();
  }
});

test('the balisong lesson renders its 3D rig and footage block in the frame under the declared CSP', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ openLinks: {}, message: { text: {} }, updateModelContext: { text: {} } });
  try {
    const { args, result } = results['balisong-y2k'];
    // A goal photo from Wikimedia Commons, as teach sends it. The image host is answered here with a small picture.
    const media = { lesson: { file: 'Balisong trainer.jpg', src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Balisong_trainer.jpg/960px-Balisong_trainer.jpg', page: 'https://commons.wikimedia.org/wiki/File:Balisong_trainer.jpg', width: 960, height: 640, author: 'Jane Doe', license: 'CC BY-SA 4.0', alt: 'A closed balisong trainer', caption: 'Start with a trainer' } };
    await tab.route(/upload\.wikimedia\.org/, (route) => route.fulfill({ contentType: 'image/png', body: PIXEL }));
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, media } });
    await opened(frame);
    assert.ok((await frame.locator('#safety li').count()) > 0, 'the safety box shows');
    // The goal card shows the photo, under the page's declared CSP, with its credit linking to Commons.
    const img = now(frame).locator('figure.photo img');
    await until(() => img.evaluate((i) => i.complete && i.naturalWidth), Boolean, 'the goal photo to load');
    assert.equal(await img.getAttribute('alt'), 'A closed balisong trainer');
    assert.match(await now(frame).locator('figure.photo figcaption').textContent(), /Start with a trainer\s*Picture by Jane Doe, CC BY-SA 4\.0, Wikimedia Commons/);
    await now(frame).locator('figure.photo a').click();
    await until(() => seen.links, (l) => l.includes(media.lesson.page), 'the credit link to go through the host');
    // The rig's cell is made when its step opens; shown, its canvas takes the cell's width.
    while ((await at(frame)) !== 'step-move') await press(frame);
    await until(() => frame.evaluate(() => document.querySelector('#step-move canvas')?.getBoundingClientRect().width ?? 0), (w) => w > 200, 'the rig canvas to size itself');
    assert.match(await frame.locator('#step-move').textContent(), /Pose 1 of 5/);
    // The steps block's last step names a later rig time: clicking it moves the steps card's own 3D model there. (The
    // 3D card's main button plays the move; the next step's number leaves it.)
    await onward(frame);
    assert.equal(await at(frame), 'step-how');
    await now(frame).locator('.step-list button').last().click();
    await until(() => now(frame).locator('.rig-stage').getAttribute('data-t'), (t) => t === '3.20', 'the rig to jump to the step');
    // On past Try it, by the next step's number in the outline, to the footage.
    await onward(frame);
    assert.ok((await now(frame).locator('input[type="file"]').count()) >= 2, 'a clip picker for each side, behind its Load button');
    assert.deepEqual(seen.errors, []);
    assert.deepEqual(seen.violations, []);
  } finally {
    await tab.close();
  }
});

test('in a host that takes no messages the tutor box offers the text to copy instead', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({});
  try {
    const { args, result } = results.quicksort;
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    await frame.locator('#ask-btn').click();
    await now(frame).locator('.ask-list button').first().click();
    await until(() => frame.evaluate(() => !document.getElementById('copy').hidden), Boolean, 'the copy box');
    assert.match(await frame.locator('#copy-text').inputValue(), /^I’m starting the lesson “[^”]+”\. .* Can you explain this goal\?$/);
    assert.deepEqual(seen.messages, []);
    assert.deepEqual(seen.context, [], 'no context updates to a host that does not take them');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a missed question and skipped problems come back one per cell, then the recap sends an explanation to the tutor', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ message: { text: {} }, updateModelContext: { text: {} } });
  try {
    const { args, result } = results.quicksort;
    const blocks = result.structuredContent.lesson.blocks;
    const q = blocks.find((b) => b.type === 'quiz').questions[0];
    const practice = blocks.find((b) => b.type === 'practice');
    const wrong = q.answer === 0 ? 1 : 0;
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);

    // Get the quiz wrong twice: "Not quite" with a cross and the reason, a hint under it, Try again, then the answer
    // under both. Each comment stays as the next one comes, and "Not quite" shows once.
    const comments = now(frame).locator('.band > .comment');
    const heads = () => comments.locator('.band-h').allTextContents();
    while ((await at(frame)) !== 'step-check') await ((await at(frame)) === 'step-run' ? onward : press)(frame);
    await now(frame).locator('.opt').nth(wrong).click();
    await press(frame);
    assert.match(await now(frame).locator('.band').textContent(), /^Not quite/);
    assert.equal(await now(frame).locator('.opt.wrong .key .disc.wrong').count(), 1, 'a cross on the wrong pick');
    assert.match(await now(frame).locator('.band').textContent(), /This question comes back at the end\.$/);
    assert.equal(await label(frame), 'Try again');
    assert.equal(await now(frame).locator('.opt.wrong').count(), 1, 'the wrong pick is marked');
    // One button beside Try again: the hint first, then Show answer.
    assert.deepEqual(await now(frame).locator('.acts .sec button').allTextContents(), ['Need a hint?']);
    await now(frame).getByRole('button', { name: 'Need a hint?' }).click();
    assert.deepEqual(await heads(), ['Not quite', 'Hint']);
    assert.match(await comments.last().textContent(), new RegExp(`^Hint\\s*${q.hint}`));
    assert.deepEqual(await now(frame).locator('.acts .sec button').allTextContents(), ['Show answer']);
    await press(frame);
    await now(frame).locator('.opt').nth(wrong).click();
    await press(frame);
    assert.deepEqual(await heads(), ['Not quite', 'The answer']);
    assert.match(await comments.last().textContent(), new RegExp(`^The answer\\s*${q.options[q.answer]}`));
    assert.equal(await now(frame).locator('.opt.right .disc.right').count(), 1, 'the answer is marked');
    assert.equal(await now(frame).locator('.opt.right .tag').textContent(), 'Answer', 'and its row says so');
    assert.equal(await label(frame), 'Continue');
    while ((await at(frame)) !== 'step-practice') await press(frame);

    // Skip both practice problems: each skip moves straight on, and the last one to the review.
    for (const _ of practice.problems) await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.match(await went(frame, 'step-practice'), /2 skipped/);

    // The review: the missed question, then each skipped problem, one per cell.
    const reviews = await frame.evaluate(() => [...document.querySelectorAll('#steps > .step')].map((s) => s.id).filter((id) => id.endsWith('-review')));
    assert.deepEqual(reviews, ['step-check-0-review', ...practice.problems.map((_, i) => `step-practice-${i}-review`)]);
    assert.equal(await at(frame), 'step-check-0-review');
    assert.match(await now(frame).locator('.eyebrow').first().textContent(), /^Review 1 of 3/);
    assert.equal(await now(frame).locator('.was').textContent(), `In “${blocks.find((b) => b.id === 'check').title}” you said “${q.options[wrong]}”. Try it on a new case.`);
    // It comes back as its new case.
    await now(frame).getByText(q.again.options[q.again.answer], { exact: true }).click();
    await press(frame);
    await until(() => seen.context, (c) => c.some((t) => /"type":"review"/.test(t) && /"right":true/.test(t)), 'the review answer in the context');
    await press(frame);
    for (const _ of practice.problems) await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();

    // The recap: what happened, then an explanation in the student's own words goes to the chat.
    assert.equal(await at(frame), 'step-recap');
    const text = await now(frame).textContent();
    // The counts: the problems, skipped in the lesson and in the review; the quiz right when it came back; the run's
    // own practice, walked past. None was right first time, so nothing says "correct".
    assert.match(text, /\D2 skipped 1 answered right in the review 1 not tried /);
    assert.doesNotMatch(text, /\d correct|\d not quite/);
    // Explaining it back comes first, open, and beside the recap's main button rather than in its place.
    await now(frame).locator('#explain-text').fill('Quicksort picks a pivot and splits the list around it, then sorts each side.');
    await now(frame).getByRole('button', { name: 'Send to Claude' }).click();
    await until(() => seen.messages, (m) => m.length === 1, 'the explanation sent');
    assert.match(seen.messages[0], /in my own words/);
    assert.match(seen.messages[0], /Quicksort picks a pivot/);
    assert.match(seen.messages[0], /Don't rewrite it for me/);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('move freely: the step bar goes anywhere, any question can be skipped, and the settings change the view and the look', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const { args, result } = results.quicksort;
    const blocks = result.structuredContent.lesson.blocks;
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    await press(frame); // past the opening card, where the step bar shows
    // A chip for the goal, each step and the recap; following the chat by default.
    assert.equal(await frame.locator('.chip').count(), blocks.length + 2);
    assert.equal(await frame.evaluate(() => document.documentElement.dataset.theme), 'light');

    // Straight to the quiz: the steps jumped past show as not started, and open when their row is pressed.
    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    await frame.locator('.chip').nth(quiz + 1).click();
    assert.equal(await at(frame), `step-${blocks[quiz].id}`);
    assert.match(await went(frame, `step-${blocks[1].id}`), /not started/);
    await until(() => seen.context, (c) => c.some((t) => new RegExp(`"step":"${quiz + 1} of`).test(t)), 'the jump in the context');

    // A question can be skipped without trying; Back returns, and Alt+Right goes on.
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.equal(await at(frame), `step-${blocks[quiz + 1].id}`);
    await back(frame);
    assert.equal(await at(frame), `step-${blocks[quiz].id}`);
    await frame.locator('body').press('Alt+ArrowRight');
    assert.equal(await at(frame), `step-${blocks[quiz + 1].id}`);

    // Settings: the whole lesson at once, with nothing to press to move on; then back to one step at a time.
    await frame.locator('#settings-btn').click();
    await frame.locator('label.seg', { hasText: 'Whole lesson' }).click();
    assert.equal(await frame.locator('.step[data-state="now"]').count(), blocks.length + 2);
    assert.equal(await frame.locator('.btn-go:visible', { hasText: 'Continue' }).count(), 0);
    await frame.locator('label.seg', { hasText: 'One step' }).click();
    assert.equal(await frame.locator('.step[data-state="now"]').count(), 1);

    // The look: dark, then the chat's own (this host names none, so the system's: light).
    await frame.locator('label.seg', { hasText: 'Dark' }).click();
    assert.equal(await frame.evaluate(() => document.documentElement.dataset.theme), 'dark');
    await frame.locator('label.seg', { hasText: 'Match the chat' }).click();
    assert.equal(await frame.evaluate(() => document.documentElement.dataset.theme), 'light');

    // Style, text size and font: Claude's look in plain text by default, and each change shows at once.
    const look = () => frame.evaluate(() => { const d = document.documentElement.dataset; return [d.style, d.text, d.font]; });
    // In the chat, always Claude's own look: a style is for the side panel and full screen, and picked there.
    assert.deepEqual(await look(), ['claude', 'normal', 'plain']);
    assert.equal(await frame.locator('input[name="style"]:checked').inputValue(), 'claude');
    assert.ok(await frame.locator('#style-pick').isHidden(), 'no style to pick in the chat');
    const body = () => frame.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.step[data-state="now"] .cell')).fontSize));
    const before = await body();
    for (const choice of ['Larger', 'Book']) await frame.locator('label.seg', { hasText: choice }).click();
    assert.deepEqual(await look(), ['claude', 'larger', 'book'], 'inline keeps Claude\'s look; the rest change at once');
    assert.ok(await body() > before * 1.2, 'Larger text is larger');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test("in the chat: the page shows the chat through, takes the chat's colours and font, and offers fullscreen", { timeout: 60000 }, async () => {
  const styles = { variables: { '--color-background-primary': 'rgb(1, 2, 3)', '--color-text-primary': 'rgb(4, 5, 6)', '--font-sans': 'Georgia, serif' } };
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } }, { theme: 'light', styles, displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'] });
  try {
    const { args, result } = results.quicksort;
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    const look = () =>
      frame.evaluate(() => {
        const cell = getComputedStyle(document.querySelector('.step[data-state="now"] .cell'));
        return { body: getComputedStyle(document.body).backgroundColor, card: cell.backgroundColor, surface: cell.getPropertyValue('--ds-surface').trim(), ink: cell.color, font: cell.fontFamily };
      });
    // Inline, the page paints nothing behind the cards and wears the chat's own look: its colours and font (which
    // arrive with the host's context, a moment after the lesson may have opened). A card has no fill, so the chat
    // shows through it too; what is filled inside it (an option, a field) takes the chat's surface colour.
    await until(() => hostColours(frame), Boolean, "the chat's colours");
    assert.deepEqual(await look(), { body: 'rgba(0, 0, 0, 0)', card: 'rgba(0, 0, 0, 0)', surface: 'rgb(1, 2, 3)', ink: 'rgb(4, 5, 6)', font: 'Georgia, serif' });
    const style = () => frame.evaluate(() => document.documentElement.dataset.style);
    assert.equal(await style(), 'claude');
    await press(frame);
    await frame.locator('#settings-btn').click();
    // A mode the chat is not in paints a page of its own, in the page's own colours.
    await frame.locator('label.seg', { hasText: 'Dark' }).click();
    assert.deepEqual(await look(), { body: 'rgb(48, 48, 46)', card: 'rgba(0, 0, 0, 0)', surface: '#30302E', ink: 'rgb(250, 249, 245)', font: 'Georgia, serif' });
    assert.equal(await hostColours(frame), false, "none of the chat's colours");
    await frame.locator('label.seg', { hasText: 'Match the chat' }).click();
    // Fullscreen is offered and asked for on a click; the button then takes the student back.
    const full = frame.locator('#full-btn');
    assert.ok(await full.isVisible(), 'the fullscreen button shows where the host offers fullscreen');
    await full.click();
    await until(() => seen.modes, (m) => m.length === 1, 'the fullscreen request');
    assert.equal(seen.modes[0], 'fullscreen');
    // The host records the request before it answers; the page changes once the answer arrives.
    await until(() => full.getAttribute('aria-label'), (l) => l === 'Back to the chat', 'the button to offer the way back');
    // Fullscreen starts in Claude's look too, and shows the style picked there; back in the chat, Claude's look again.
    assert.equal(await style(), 'claude');
    await frame.locator('label.seg', { hasText: 'Bold' }).click();
    assert.equal(await style(), 'bold');
    await full.click();
    await until(() => seen.modes, (m) => m.length === 2, 'the request to go back');
    assert.equal(seen.modes[1], 'inline');
    await until(() => full.getAttribute('aria-label'), (l) => l === 'Expand', 'the button to offer fullscreen again');
    assert.equal(await style(), 'claude');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('how sure: a confident mistake is a surprise the tutor hears of, and a lucky guess comes back in the review', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const { args, result } = results.quicksort;
    const blocks = result.structuredContent.lesson.blocks;
    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    const q = blocks[quiz].questions[0];
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    const toRecap = async () => {
      await frame.locator('.chip').last().click();
      for (let k = 0; k < 5 && (await at(frame)) !== 'step-recap'; k++) {
        await now(frame).getByRole('button', { name: /Continue|Skip/ }).first().click();
      }
    };

    // Sure, and wrong: a surprise, with why that answer is wrong, then one more try.
    await toQuestions(frame);
    assert.equal(await at(frame), `step-${blocks[quiz].id}`);
    const wrong = q.answer === 0 ? 1 : 0;
    await now(frame).locator('.opt').nth(wrong).click();
    await checkAs(frame, 'Sure');
    const surprise = await now(frame).locator('.band').textContent();
    assert.match(surprise, /^Not quite, and you were sure/);
    assert.ok(surprise.includes(q.why[wrong]), 'it names the misconception');
    await until(() => seen.context, (c) => c.some((t) => /"sure":"sure"/.test(t) && /"right":false/.test(t)), 'the confident miss in the context');
    await press(frame); // Try again
    await now(frame).locator('.opt').nth(q.answer).click();
    assert.equal(await label(frame), 'Check', 'the second try is a plain Check');
    await press(frame);
    assert.match(await now(frame).locator('.band').textContent(), /^Correct/);
    await toRecap();
    assert.equal(await now(frame).locator('.tally').textContent(), '1 not quite 3 not tried ');
    await until(() => seen.context, (c) => c.some((t) => /"sureButWrong":\["\\"check\\" #1/.test(t)), 'the confident mistake for the tutor');

    // Start over, in Settings (it asks first); a right guess says so and comes back in the review.
    await frame.locator('#settings-btn').click();
    await frame.locator('#restart').getByRole('button', { name: 'Start over' }).click();
    await frame.locator('#restart').getByRole('button', { name: 'Clear and start again' }).click();
    await opened(frame);
    await toQuestions(frame);
    await now(frame).locator('.opt').nth(q.answer).click();
    await checkAs(frame, 'Not sure');
    await until(() => seen.context, (c) => c.some((t) => /"right":true/.test(t) && /"sure":"not sure"/.test(t)), 'it in the context, in the button’s own words');
    assert.doesNotMatch(seen.context.join('\n'), /guess/);
    // Correct but not sure: a question mark, and a reason to write before moving on; then the lesson's reason beside it.
    assert.match(await now(frame).locator('.band').textContent(), /^Correct, but you weren’t sure/);
    assert.equal(await now(frame).locator('.opt.unsure .key .disc.unsure').count(), 1);
    assert.equal(await label(frame), 'Explain');
    assert.equal(await primary(frame).getAttribute('aria-disabled'), 'true', 'a reason first');
    await now(frame).locator('.band .explain').fill('A sorted array makes the pivot the largest item every time.');
    await press(frame);
    const reason = await now(frame).locator('.band').textContent();
    assert.match(reason, /^Correct, but you weren’t sure\s*You said “A sorted array makes the pivot/);
    assert.ok(reason.includes(q.because), "the lesson's reason beside it");
    assert.match(reason, /comes back at the end/);
    await until(() => seen.context, (c) => c.some((t) => /"explained":"A sorted array/.test(t)), 'the reason in the context');
    while ((await at(frame)) !== 'step-practice') await press(frame); // Continue, then on past the table
    await now(frame).getByRole('button', { name: /Skip/ }).first().click();
    await frame.locator('.chip').last().click();
    const review = frame.locator('.step[data-state="now"]');
    for (let k = 0; k < 3 && !(await at(frame)).endsWith('-review'); k++) await back(frame);
    assert.equal(await review.locator('.was').textContent(), `In “${blocks[quiz].title}” you got it right, but weren’t sure. Try it on a new case.`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// A host may keep an older copy of the page and show it a lesson written for a newer one. These tests give the page
// such lessons directly, as that host would, past the server, which checks every lesson strictly.
const withLesson = (lesson) => ({ ...results.quicksort.result, structuredContent: { ...results.quicksort.result.structuredContent, lesson } });
const stepIds = (frame) => frame.evaluate(() => [...document.querySelectorAll('#steps > .step')].map((s) => s.id));

test('a lesson written for a newer page opens: fields the page does not know are ignored on the lesson, its blocks and its questions', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const lesson = structuredClone(results.quicksort.result.structuredContent.lesson);
    Object.assign(lesson, { minutes: 12, voice: { tone: 'coach' } });
    lesson.blocks[0].emphasis = 'key idea';
    const quiz = lesson.blocks.find((b) => b.type === 'quiz');
    Object.assign(quiz.questions[0], { difficulty: 2, media: { kind: 'gif', alt: 'The pivot moving to its place' } });
    lesson.blocks.find((b) => b.type === 'practice').problems[0].steps = ['Count the comparisons on each pass.'];
    await bridge.sendToolInput({ arguments: { research: results.quicksort.args.research, lesson } });
    await bridge.sendToolResult(withLesson(lesson));
    await opened(frame);
    assert.deepEqual(await stepIds(frame), ['step-goal', ...lesson.blocks.map((b) => `step-${b.id}`), 'step-recap']);
    assert.equal(await now(frame).locator('#goal-title').textContent(), lesson.goal);
    // The question with new fields asks as before.
    await toQuestions(frame);
    assert.equal(await at(frame), `step-${quiz.id}`);
    assert.equal(await now(frame).locator('.opt').count(), quiz.questions[0].options.length);
    assert.equal(await frame.locator('.left-out').count(), 0, 'nothing left out');
    await shoot(tab, frame, 'lesson-newer-fields');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a block or a question the page cannot show is left out with a short note where it was, and the rest is shown', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const lesson = structuredClone(results.quicksort.result.structuredContent.lesson);
    // Block types and a question kind this page does not know.
    lesson.blocks.splice(2, 0, { type: 'video', id: 'clip', title: 'Watch a pro partition', url: 'https://example.com/partition.mp4', sources: [1] });
    lesson.blocks.push({ type: 'poll', id: 'poll', q: 'How did that go?', sources: [1] });
    const quiz = lesson.blocks.find((b) => b.type === 'quiz');
    quiz.questions.unshift({ kind: 'match', q: 'Match each part to its job.', pairs: [['pivot', 'splits the list']] });
    await bridge.sendToolResult(withLesson(lesson));
    await opened(frame);
    const shown = lesson.blocks.filter((b) => b.id !== 'clip' && b.id !== 'poll');
    assert.deepEqual(await stepIds(frame), ['step-goal', ...shown.map((b) => `step-${b.id}`), 'step-recap']);

    // The note sits where the video was: at the top of the step after it.
    for (const b of shown.slice(0, 2)) {
      await press(frame);
      assert.equal(await at(frame), `step-${b.id}`);
      assert.equal(await now(frame).locator('.left-out').count(), 0);
    }
    await onward(frame); // from the run
    assert.equal(await at(frame), `step-${shown[2].id}`);
    assert.match(await now(frame).locator('.left-out').textContent(), /“Watch a pro partition” couldn’t be shown on this page/);
    await shoot(tab, frame, 'lesson-left-out');

    // The quiz asks the question it can show, and says one was left out.
    await frame.locator('.chip').nth(shown.indexOf(quiz) + 1).click();
    assert.equal(await at(frame), `step-${quiz.id}`);
    assert.match(await now(frame).locator('.left-out').textContent(), /1 question here couldn’t be shown on this page/);
    assert.equal(await now(frame).locator('.opt').count(), quiz.questions[1].options.length);

    // The block left out after the last one is noted on the recap.
    await frame.locator('.chip').last().click();
    assert.equal(await at(frame), 'step-recap');
    assert.match(await now(frame).locator('.left-out').textContent(), /^A part of the lesson couldn’t be shown on this page/);

    // The model hears what was left out and why, so the tutor can teach it in the chat.
    const told = await until(() => seen.context, (c) => c.some((t) => /"leftOut"/.test(t)), 'what was left out, in the context');
    const last = told.findLast((t) => /"leftOut"/.test(t));
    assert.match(last, /blocks\[2\]\.type: must be one of/);
    assert.match(last, new RegExp(`blocks\\[${lesson.blocks.indexOf(quiz)}\\]\\.questions\\[0\\]\\.kind: must be one of`));
    assert.match(last, /blocks\[6\]\.type: must be one of/);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a lesson the page cannot show at all gets a plain screen that says what to do; what the page found goes to the model, folded away on the page', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const screen = () =>
      frame.evaluate(() => ({
        heading: document.getElementById('msg-title').textContent,
        shown: document.getElementById('nb').innerText,
        folded: document.getElementById('msg-more')?.open === false,
        details: document.getElementById('msg-more')?.textContent ?? null,
      }));
    // Nothing in it this page can show.
    const lesson = { topic: 'Quicksort', goal: 'Sort a list with quicksort.', blocks: [{ type: 'video', id: 'clip', url: 'https://example.com/partition.mp4', sources: [1] }, { type: 'hologram', id: 'model', sources: [1] }] };
    await bridge.sendToolResult(withLesson(lesson));
    const s = await until(screen, (x) => x.heading !== '', 'a screen in place of the lesson');
    assert.equal(s.heading, 'This lesson can’t be shown');
    assert.match(s.shown, /Ask Claude to make it again/);
    assert.doesNotMatch(s.shown, /blocks\[|must be|does not take/, 'no validator text in view');
    assert.equal(s.folded, true, 'the details are folded');
    assert.match(s.details, /blocks\[0\]\.type: must be one of/);
    await until(() => seen.context, (c) => /blocks\[0\]\.type: must be one of/.test(c.at(-1) ?? ''), 'what the page found, in the context');
    await shoot(tab, frame, 'lesson-cannot-show');

    // A result without the research the lesson was built from gets the same care.
    await bridge.sendToolResult({ content: [{ type: 'text', text: 'Lesson' }], structuredContent: { lesson: results.quicksort.args.lesson } });
    const n = await until(screen, (x) => x.heading !== s.heading, 'the next screen');
    assert.equal(n.heading, 'No lesson to show');
    assert.match(n.shown, /Ask Claude to make it again/);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});
