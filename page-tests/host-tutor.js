// npm run test:host (this file: node --test page-tests/host-tutor.js)
//
// Help from the tutor, and a page that says honestly what happened to a message, by the button that sent it: the
// first question under Ask is a full request for the step, with no JSON in it (where the student is goes to the model's
// context too); a message the chat may not have taken is offered to copy; a lesson that can't be shown has a one-press
// retry; the loading card shows the topic and goal; and the letter keys pick answers only from the open card.
// host-ask.js covers the list Ask opens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, load, openHost, msg, until, now, press, opened, shoot, at, toQuestions, checkAs } from './harness.js';

useHost();

const BOTH = { message: { text: {} }, updateModelContext: { text: {} } };
const CHECK = 'Check the chat. Send it there if Claude asks.';
const COPY = 'If it didn’t reach the chat, you can copy it from here.';

// A request the student can send as it is: it asks something, it doesn't stop on a colon for them to finish, and it
// has no JSON in it.
function assertRequest(m, what) {
  assert.match(m, /\?|Explain it like I’m 5 with a new comparison, not one from the lesson\.$/, `${what} asks something: ${m}`);
  assert.doesNotMatch(m.trim(), /:$/, `${what} is not left for the student to finish: ${m}`);
  assert.doesNotMatch(m, /JSON|\{"|"\w+":/, `${what} has no JSON: ${m}`);
}

// The host answers messages with fn from now on (the harness's own handler only records them).
function answer(bridge, seen, fn) {
  bridge.onmessage = undefined;
  bridge.onmessage = async (p) => {
    seen.messages.push(p.content.map((c) => c.text).join('\n'));
    return fn();
  };
}

// What the note about the last message says, once it shows (null until then): the only sign on the page of what
// happened to the message.
const note = async (frame) => ((await frame.locator('#tutor-note').isVisible()) ? frame.locator('#tutor-note').textContent() : null);
const copyShown = (frame) => frame.evaluate(() => !document.getElementById('copy').hidden && !document.getElementById('tutor').hidden);

// Ask in the open card opens its list of questions, and a tap on the first sends it: the one for where the student is.
async function askFirst(frame) {
  await frame.locator('#ask-btn').click();
  await now(frame).locator('.ask-list button').first().click();
}
// Sends Ask's first question in the open card and returns the one message that went.
async function ask(frame, seen) {
  const before = seen.messages.length;
  await askFirst(frame);
  await until(() => note(frame), (t) => t === CHECK, 'the note after Ask');
  assert.equal(seen.messages.length, before + 1, 'one question, one message');
  assert.equal(await now(frame).locator('.foot + #tutor').count(), 1, 'the note sits where the list was, over the card’s buttons');
  assert.equal(await copyShown(frame), false, 'no text box when the message went');
  return seen.messages.at(-1);
}
// The structured content of an example the harness does not teach, as teach would send it (no photos).
async function taught(name) {
  const ex = await load(name);
  const r = ex.research;
  return { content: [{ type: 'text', text: `Lesson: ${ex.lesson.topic}` }], structuredContent: { brief: { topic: r.topic, kind: r.kind, sources: r.sources, references: r.references ?? [], safety: r.safety ?? [] }, lesson: ex.lesson, media: {} } };
}

test('Ask’s first question is one full request, for every kind of step, with no JSON; where the student is still goes to the model context', { timeout: 120000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    const { args, result } = results.quicksort;
    const { topic, blocks } = result.structuredContent.lesson;
    const quiz = blocks.find((b) => b.type === 'quiz');
    const q = quiz.questions[0];
    const wrong = q.answer === 0 ? 1 : 0;
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);

    // The goal: what it means, in plain words.
    const goal = await ask(frame, seen);
    assertRequest(goal, 'the goal');
    assert.ok(goal.startsWith(`I’m starting the lesson “${topic}”.`) && goal.includes(result.structuredContent.lesson.goal), goal);

    // Every block says which step it is, by number and name, and the lesson; a quiz says the question and what was
    // answered, and that it was not right.
    await press(frame);
    for (const [k, b] of blocks.entries()) {
      if (k > 0) await frame.locator('.chip').nth(k + 1).click();
      assert.equal(await at(frame), `step-${b.id}`);
      if (b === quiz) {
        await now(frame).locator('.opt').nth(wrong).click();
        await press(frame);
        assert.match(await now(frame).locator('.band').textContent(), /^Not quite/);
      }
      const m = await ask(frame, seen);
      assertRequest(m, `step ${k + 1} (${b.type})`);
      assert.ok(m.startsWith(`I’m on step ${k + 1} of ${blocks.length}, “${b.title}”, in the lesson “${topic}”.`), m);
      if (b === quiz) {
        assert.ok(m.includes(`“${q.q}”`), m);
        assert.ok(m.includes(`I answered “${q.options[wrong]}”, but it wasn’t right.`), m);
        await shoot(tab, frame, 'tutor');
        // The answer, and where the student is, reached the model's context; the message did not need them as JSON.
        const told = await until(() => seen.context, (c) => c.some((t) => /"type":"quiz"/.test(t) && /"right":false/.test(t)), 'the answer in the context');
        assert.match(told.at(-1), /^Where the student is in the lesson \(JSON\): /);
      }
      if (b.type === 'practice') assert.ok(m.includes(`“${b.problems[0].q}”`), m);
    }

    // The review card for the missed question, then the recap.
    await frame.locator('.chip').last().click();
    await frame.locator('.chip').nth(blocks.length + 1).click();
    assert.equal(await at(frame), `step-${quiz.id}-0-review`);
    const review = await ask(frame, seen);
    assertRequest(review, 'the review');
    // The question it asks: the missed one's new case.
    assert.ok(review.includes(`“${q.again.q}”`) && /missed/.test(review), review);
    assert.ok(review.startsWith(`I’m reviewing step ${blocks.indexOf(quiz) + 1} of ${blocks.length}, “${quiz.title}”, in the lesson “${topic}”.`), review);
    await frame.locator('.chip').last().click();
    assert.equal(await at(frame), 'step-recap');
    const recap = await ask(frame, seen);
    assertRequest(recap, 'the recap');
    // Not every check was answered: at the recap, not done.
    assert.ok(recap.startsWith(`I’m at the recap of the lesson “${topic}”.`), recap);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }

  // The other kinds of step: a diagram, the 3D move, how-to steps and footage (balisong); code, a cycle and flashcards
  // (Python, which is not loaded here: Ask does not need it).
  for (const name of ['balisong-y2k', 'python-basics']) {
    const { tab, frame, bridge, seen } = await openHost(BOTH);
    try {
      await tab.route('https://cdn.jsdelivr.net/**', (route) => route.abort());
      const result = name === 'python-basics' ? await taught(name) : results[name].result;
      const { topic, blocks } = result.structuredContent.lesson;
      await bridge.sendToolResult(result);
      await opened(frame);
      await press(frame);
      for (const [k, b] of blocks.entries()) {
        if (k > 0) await frame.locator('.chip').nth(k + 1).click();
        assert.equal(await at(frame), `step-${b.id}`);
        const m = await ask(frame, seen);
        assertRequest(m, `${name} step ${k + 1} (${b.type}${b.task ? ` ${b.task}` : ''})`);
        assert.ok(m.startsWith(`I’m on step ${k + 1} of ${blocks.length}, “${b.title}”, in the lesson “${topic}”.`), m);
        if (b.type === 'code') assert.ok(m.includes(`“${b.prompt}”`), m);
      }
      // Nothing went wrong but the Python download this test blocks.
      assert.deepEqual(seen.errors.filter((e) => !(name === 'python-basics' && /^Failed to load resource/.test(e))), []);
    } finally {
      await tab.close();
    }
  }
});

test('after a send the page says to check the chat; a message turned down or not answered is offered to copy, words only; the buttons stay usable', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    const { result } = results.quicksort;
    await bridge.sendToolResult(result);
    await opened(frame);

    // Turned down: not called a failure, the words offered to copy, and Ask works again.
    answer(bridge, seen, () => ({ isError: true }));
    await askFirst(frame);
    await until(() => note(frame), (t) => t === COPY, 'the copy note');
    assert.ok(await copyShown(frame), 'the text to copy');
    const words = await frame.locator('#copy-text').inputValue();
    assert.equal(words, seen.messages.at(-1), 'the copy box holds what was sent, nothing more');
    assertRequest(words, 'the text to copy');
    assert.equal(await frame.evaluate(() => document.activeElement?.id), 'copy-text', 'ready to copy');
    assert.equal(await frame.locator('#ask-btn').getAttribute('aria-disabled'), null);
    await askFirst(frame);
    await until(() => seen.messages, (m) => m.length === 2, 'a second try');

    // Not answered (an error, or no answer in time): the same.
    answer(bridge, seen, () => {
      throw new Error('declined');
    });
    await askFirst(frame);
    await until(() => seen.messages, (m) => m.length === 3, 'a third try');
    await until(() => note(frame), (t) => t === COPY, 'the copy note again');

    // Taken: check the chat, and the copy box goes.
    answer(bridge, seen, () => ({}));
    await askFirst(frame);
    await until(() => note(frame), (t) => t === CHECK, 'the check-the-chat note');
    assert.equal(await copyShown(frame), false);

    // Turned down after the student moved on (Claude waited for them to allow it): offered on the card they are on,
    // and Ask there does nothing until the first message is settled.
    let decline;
    answer(bridge, seen, () => new Promise((_, reject) => (decline = reject)));
    await askFirst(frame);
    await until(() => seen.messages, (m) => m.length === 5, 'the waiting message');
    const waited = seen.messages.at(-1);
    await press(frame);
    assert.equal(await at(frame), `step-${result.structuredContent.lesson.blocks[0].id}`);
    await frame.locator('#ask-btn').click();
    assert.ok(await now(frame).locator('.ask-list').isHidden(), 'Ask waits while a message is on its way: no list');
    assert.match(await note(frame), /^Your last message is still on its way to the chat\./, 'and it says so');
    decline(new Error('declined'));
    await until(() => copyShown(frame), Boolean, 'the copy box');
    assert.equal(await now(frame).locator('.foot + #tutor #copy-text').inputValue(), waited, 'on the open card, over its buttons, with the message that waited');
    assert.equal(await note(frame), COPY);
    assert.equal(seen.messages.length, 5, 'one message at a time');
    answer(bridge, seen, () => ({}));

    // The recap's Send to Claude: the same words on the page, and it sends again when pressed again.
    await frame.locator('.chip').last().click();
    assert.equal(await at(frame), 'step-recap');
    await now(frame).locator('#explain-text').fill('Quicksort splits the list around a pivot.');
    const send = now(frame).getByRole('button', { name: 'Send to Claude' });
    const recapNote = now(frame).locator('.explain-back .small-note[aria-live]');
    assert.equal(await recapNote.textContent(), 'Claude checks it against the sources and answers in the chat.', 'what the button does, before a press');
    await send.click();
    await until(() => recapNote.textContent(), (t) => t === CHECK, 'the recap note');
    const sent = seen.messages.length;
    assert.match(seen.messages.at(-1), /Quicksort splits the list around a pivot\./);
    assert.doesNotMatch(seen.messages.at(-1), /JSON|\{"/);
    await send.click();
    await until(() => seen.messages, (m) => m.length === sent + 1, 'sent again');
    answer(bridge, seen, () => ({ isError: true }));
    await send.click();
    await until(() => recapNote.textContent(), (t) => t === COPY, 'the recap copy note');
    assert.equal(await now(frame).locator('.explain-back .small-note[aria-live] + #tutor #copy-text').inputValue(), seen.messages.at(-1), 'offered under the recap’s note');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// The line about a message sent by the button named name, in the open card: it comes just after the part of the card
// that holds the button, and starts below the button, less than two button heights down (a row of buttons between, at
// most: the actions wrap on a phone).
async function assertByButton(frame, name) {
  const pos = await frame.evaluate((name) => {
    const b = [...document.querySelectorAll('.step[data-state="now"] button')].find((x) => x.textContent === name);
    const box = document.getElementById('tutor');
    const r = b.getBoundingClientRect();
    return { after: box.previousElementSibling?.contains(b) ?? false, gap: Math.round(document.getElementById('tutor-note').getBoundingClientRect().top - r.bottom), height: Math.round(r.height) };
  }, name);
  assert.ok(pos.after, `just after the part of the card that holds “${name}”: ${JSON.stringify(pos)}`);
  assert.ok(pos.gap >= 0 && pos.gap < 2 * pos.height, `right below “${name}”: ${JSON.stringify(pos)}`);
}
// A phone: by the foot of a long card, its header is out of view.
async function phone(tab) {
  await tab.setViewportSize({ width: 390, height: 700 });
  await tab.evaluate(() => (document.getElementById('f').style.width = '390px'));
}

test('a button lower in a card says what happened right below it: Ask Claude to check it, Ask about this line', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    await phone(tab);
    const { result } = results.quicksort;
    const blocks = result.structuredContent.lesson.blocks;
    const k = blocks.findIndex((b) => b.type === 'quiz');
    const q = blocks[k].questions[0];
    await bridge.sendToolResult(result);
    await opened(frame);
    await press(frame);
    // On a phone the bar of segments opens the Steps list.
    await frame.locator('#segs').click();
    await frame.locator('#step-map button').nth(k + 1).click();

    // Right but not sure: the student says why, then asks the tutor to check it.
    await now(frame).locator('.opt').nth(q.answer).click();
    await checkAs(frame, 'Not sure');
    const reason = 'The pivot ends up where it belongs.';
    await now(frame).locator('textarea.explain').fill(reason);
    await press(frame);
    await now(frame).getByRole('button', { name: 'Ask Claude to check it' }).click();
    await until(() => note(frame), (t) => t === CHECK, 'the note');
    assert.equal(seen.messages.length, 1, 'one press, one message');
    assertRequest(seen.messages[0], 'the reason to check');
    assert.ok(seen.messages[0].startsWith(`I’m on step ${k + 1} of ${blocks.length}, “${blocks[k].title}”, in the lesson “${result.structuredContent.lesson.topic}”. Is my reason right?`) && seen.messages[0].includes(reason), seen.messages[0]);
    await assertByButton(frame, 'Ask Claude to check it');
    assert.equal(await now(frame).locator('.foot + #tutor').count(), 0, 'not over the card’s buttons, where Ask’s is');
    await shoot(tab, frame, 'tutor-check');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }

  // A line of code, in a host that turns the message down: the words to copy are below the line's card too.
  const { tab: tab2, frame: frame2, bridge: bridge2, seen: seen2 } = await openHost(BOTH);
  try {
    await phone(tab2);
    await tab2.route('https://cdn.jsdelivr.net/**', (route) => route.abort());
    const result = await taught('python-basics');
    const blocks = result.structuredContent.lesson.blocks;
    const k = blocks.findIndex((b) => b.type === 'code');
    const lines = blocks[k].code.split('\n');
    const n = lines.findIndex((l) => l.trim()) + 1;
    await bridge2.sendToolResult(result);
    await opened(frame2);
    await press(frame2);
    await frame2.locator('#segs').click();
    await frame2.locator('#step-map button').nth(k + 1).click();
    assert.equal(await at(frame2), `step-${blocks[k].id}`);
    await now(frame2).getByRole('button', { name: new RegExp(`^Line ${n}\\b`) }).click();

    answer(bridge2, seen2, () => ({ isError: true }));
    await now(frame2).getByRole('button', { name: 'Ask about this line' }).click();
    await until(() => note(frame2), (t) => t === COPY, 'the copy note');
    const m = seen2.messages.at(-1);
    assertRequest(m, 'the line');
    assert.ok(m.startsWith(`I’m on step ${k + 1} of ${blocks.length}, “${blocks[k].title}”, in the lesson “${result.structuredContent.lesson.topic}”. Can you explain line ${n} of the Python code, \`${lines[n - 1].trim()}\`?`), m);
    assert.equal(await frame2.locator('#copy-text').inputValue(), m, 'the words to copy, nothing more');
    assert.equal(await frame2.evaluate(() => document.activeElement?.id), 'copy-text', 'ready to copy');
    await assertByButton(frame2, 'Ask about this line');

    // Taken: check the chat, in the same place, and the box to copy goes.
    answer(bridge2, seen2, () => ({}));
    await now(frame2).getByRole('button', { name: 'Ask about this line' }).click();
    await until(() => note(frame2), (t) => t === CHECK, 'the check-the-chat note');
    assert.equal(await copyShown(frame2), false);
    await assertByButton(frame2, 'Ask about this line');

    // Closing the line's card closes what it said; opening it again brings it back.
    await now(frame2).getByRole('button', { name: 'Close' }).click();
    assert.ok(await frame2.locator('#tutor-note').isHidden(), 'gone with the card');
    await now(frame2).getByRole('button', { name: new RegExp(`^Line ${n}\\b`) }).click();
    assert.ok(await frame2.locator('#tutor-note').isVisible(), 'back with the card');

    // Closed while the message was on its way, then turned down: the words to copy still show, over the card's buttons.
    let decline;
    answer(bridge2, seen2, () => new Promise((_, reject) => (decline = reject)));
    const sent = seen2.messages.length;
    await now(frame2).getByRole('button', { name: 'Ask about this line' }).click();
    await until(() => seen2.messages, (all) => all.length === sent + 1, 'the waiting message');
    await now(frame2).getByRole('button', { name: 'Close' }).click();
    decline(new Error('declined'));
    await until(() => note(frame2), (t) => t === COPY, 'the copy note');
    assert.equal(await now(frame2).locator('.foot + #tutor').count(), 1, 'over the card’s buttons');
    assert.equal(await frame2.locator('#copy-text').inputValue(), seen2.messages.at(-1));
    assert.ok(await frame2.locator('#copy-text').isVisible(), 'where it can be seen');
    assert.deepEqual(seen2.errors.filter((e) => !/^Failed to load resource/.test(e)), []);
  } finally {
    await tab2.close();
  }
});

test('in a host that takes no messages, Ask’s first question is shown to copy, and nothing else opens', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({});
  try {
    await bridge.sendToolResult(results.quicksort.result);
    await opened(frame);
    assert.equal(await copyShown(frame), false, 'no text box before Ask');
    await askFirst(frame);
    await until(() => copyShown(frame), Boolean, 'the copy box');
    assert.equal(await note(frame), 'Copy this into the chat to send it.');
    assertRequest(await frame.locator('#copy-text').inputValue(), 'the text to copy');
    assert.deepEqual(seen.messages, []);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a lesson that can’t be shown offers a one-press retry; a failed call does not; a result with nothing in it shows no details', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    const heading = () => frame.locator('#msg-title').textContent();
    const retry = frame.getByRole('button', { name: 'Ask Claude to make it again' });
    const base = results.quicksort.result;

    // Unreadable: the request and the first thing the page found.
    const lesson = { topic: 'Quicksort', goal: 'Sort a list with quicksort.', blocks: [{ type: 'video', id: 'clip', url: 'https://example.com/a.mp4', sources: [1] }] };
    await bridge.sendToolResult({ ...base, structuredContent: { ...base.structuredContent, lesson } });
    await until(heading, (t) => t === 'This lesson can’t be shown', 'the unreadable screen');
    await retry.click();
    await until(() => seen.messages, (m) => m.length === 1, 'the retry message');
    const [first] = seen.messages;
    assert.match(first, /^Can you make the lesson again\?/);
    assert.match(first, /blocks\[0\]\.type: must be one of/);
    assert.equal(first.split('\n').filter(Boolean).length, 2, 'the request and one line of details');
    await until(() => note(frame), (t) => t === CHECK, 'the note under the button');
    await shoot(tab, frame, 'tutor-retry');
    await retry.click();
    await until(() => seen.messages, (m) => m.length === 2, 'the button stays usable');

    // Missing: the lesson without its research.
    await bridge.sendToolResult({ content: [{ type: 'text', text: 'Lesson' }], structuredContent: { lesson: results.quicksort.args.lesson } });
    await until(heading, (t) => t === 'No lesson to show', 'the missing screen');
    assert.equal(await frame.locator('#tutor').isHidden(), true, 'the last screen’s note is gone');
    await retry.click();
    await until(() => seen.messages, (m) => m.length === 3, 'the missing retry');
    assert.match(seen.messages[2], /^Can you make the lesson again\?[^\n]*\n+The result did not have/);

    // A result that is neither a lesson nor an error: "missing", with no details (its text is for the model).
    await bridge.sendToolResult({ content: [{ type: 'text', text: 'Lesson: Quicksort\nFile: /tmp/lesson.html' }] });
    await until(() => frame.locator('#msg-detail').textContent(), (t) => t === '', 'the details cleared');
    assert.equal(await heading(), 'No lesson to show');
    assert.ok(await frame.locator('#msg-more').isHidden(), 'no Details');
    assert.doesNotMatch(await frame.locator('#nb').innerText(), /File:|\/tmp\//);
    await retry.click();
    await until(() => seen.messages, (m) => m.length === 4, 'the retry with nothing found');
    assert.equal(seen.messages[3].split('\n').filter(Boolean).length, 1, 'the request alone');

    // Cancelled: a retry too.
    await bridge.sendToolCancelled({ reason: 'user action' });
    await until(heading, (t) => t === 'The lesson was stopped', 'the cancelled screen');
    assert.ok(await retry.isVisible());

    // Failed: Claude has the error and usually tries again, so no button, and the words are as before.
    await bridge.sendToolResult({ isError: true, content: [{ type: 'text', text: 'Lesson refused. Fix these: x.' }] });
    await until(heading, (t) => t === 'The lesson isn’t ready', 'the failed screen');
    assert.equal(await msg(frame), 'Claude was told what went wrong and usually tries again. If it doesn’t, ask it to.');
    assert.equal(await retry.count(), 0, 'no retry on a failed call');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('while the lesson is written the page says so, then shows its topic, its goal and its steps while photos and sources are fetched', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    const { args, result } = results.quicksort;
    const { topic, goal, blocks } = args.lesson;
    // What is written; a part still to come is empty (a bar).
    const shown = () =>
      frame.evaluate(() => ({
        heading: document.querySelector('h1').hidden ? null : document.getElementById('title').textContent,
        goal: document.getElementById('wait').hidden ? null : document.getElementById('wait-goal').textContent,
        msg: document.getElementById('msg').textContent,
        steps: [...document.querySelectorAll('#wait-plan > li')].map((li) => li.textContent),
      }));
    const named = blocks.map((b, k) => `${k + 1}${b.title}`);
    assert.deepEqual(await shown(), { heading: null, goal: '', msg: 'Writing your lesson', steps: ['', '', '', '', ''] });

    // A dash is taken out of the topic and of a step's name here already, as it will be in the lesson.
    await bridge.sendToolInputPartial({ arguments: { research: args.research, lesson: { topic: `${topic} — the pivot`, goal, blocks: [{ ...blocks[0], title: 'The pivot — it stays' }, { type: 'algorithm' }] } } });
    await until(shown, (s) => s.heading === `${topic}, the pivot`, 'the topic without its dash');
    assert.deepEqual((await shown()).steps, ['1The pivot. It stays', '', '', '', '']);
    // Arguments as they stream in (if the host sends them): the topic, the goal and each step's name once it is written.
    await bridge.sendToolInputPartial({ arguments: { research: args.research, lesson: { topic, goal, blocks: [blocks[0], { type: 'algorithm' }] } } });
    await until(shown, (s) => s.heading === topic, 'the topic from the partial arguments');
    assert.deepEqual(await shown(), { heading: topic, goal, msg: 'Writing your lesson', steps: [named[0], '', '', '', ''] });

    await bridge.sendToolInput({ arguments: args });
    await until(shown, (s) => s.msg === 'Getting photos and sources', 'the fetching message');
    assert.deepEqual(await shown(), { heading: topic, goal, msg: 'Getting photos and sources', steps: named });
    await shoot(tab, frame, 'tutor-loading');

    // The lesson replaces it: the goal is on its card, once.
    await bridge.sendToolResult(result);
    await opened(frame);
    assert.equal((await shown()).goal, null);
    assert.equal(await now(frame).locator('#goal-title').textContent(), goal);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }

  // Arguments the page can't read still say what is happening, without a made-up title.
  const { tab: tab2, frame: frame2, bridge: bridge2, seen: seen2 } = await openHost(BOTH);
  try {
    await bridge2.sendToolInput({ arguments: { research: 'r-1', lesson: { topic: 7, blocks: [] } } });
    await until(() => msg(frame2), (m) => m === 'Getting photos and sources', 'the fetching message');
    assert.ok(await frame2.locator('h1').isHidden(), 'no heading');
    assert.equal(await frame2.locator('#wait-goal').textContent(), '', 'no goal');
    assert.equal((await frame2.locator('#wait-plan').textContent()).trim(), '', 'no steps');
    assert.deepEqual(seen2.errors, []);
  } finally {
    await tab2.close();
  }
});

test('letters A to H pick answers from the open card or the page, not from the step bar or settings; the answers are named by their question', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    const { result } = results.quicksort;
    const q = result.structuredContent.lesson.blocks.find((b) => b.type === 'quiz').questions[0];
    await bridge.sendToolResult(result);
    await opened(frame);
    await toQuestions(frame);
    assert.equal(await at(frame), 'step-check');
    const picked = () => now(frame).locator('.opt input').evaluateAll((rs) => rs.findIndex((r) => r.checked));

    await frame.locator('.chip').first().focus();
    await frame.locator('.chip').first().press('b');
    assert.equal(await picked(), -1, 'not from the step bar');
    await frame.locator('#settings-btn').click();
    await frame.locator('#settings-btn').press('b');
    assert.equal(await picked(), -1, 'not from the settings button');
    const size = frame.locator('#settings input[name="text"][value="large"]');
    await size.focus();
    await size.press('b');
    assert.equal(await picked(), -1, 'not from a setting');
    assert.equal(await frame.getByRole('group', { name: 'Style', includeHidden: true }).getByRole('radio', { includeHidden: true }).count(), 3, 'the row of styles has a name');
    await frame.locator('#settings-btn').click();

    await frame.locator('body').click({ position: { x: 5, y: 5 } });
    await frame.locator('body').press('b');
    assert.equal(await picked(), 1, 'from the page');
    await now(frame).locator('h2').focus();
    await now(frame).locator('h2').press('c');
    assert.equal(await picked(), 2, 'from the open card');

    assert.equal(await now(frame).getByRole('radiogroup', { name: q.q }).count(), 1, 'the answers are named by their question');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});
