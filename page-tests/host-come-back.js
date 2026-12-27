// node --test page-tests/host-come-back.js (npm run test:host runs it with the others)
//
// Come back tomorrow, on the last card: when it is offered, each way a chat has for it, with the exact link, file or message it
// is given, and what the page says then, which is never that a reminder is set. The page's clock and time zone are fixed, and
// nothing here is opened: what the page hands to its chat is only read.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { useHost, load, openHost, until, now, primary, label, press, opened, at, client, browser, steady, setWidth, claude, paintChat, CHATS, lowContrast } from './harness.js';
import { leaf, give, walk } from './leaf.js';
import { buildLesson } from '../src/page.js';
import { askClaude, calendarFile, googleLink } from '../src/page/comeback.js';

useHost([]);
const PROBLEMS = [
  { kind: 'number', q: 'A leaf takes in 12 CO₂. How many O₂ does it give off?', answer: 12, solution: ['One O₂ for each CO₂: 12.'] },
  { kind: 'choice', q: 'You give a plant water with marked oxygen. Where does the mark turn up first?', options: ['In the bubbles', 'In the sugar'], answer: 0, why: [null, 'The oxygen of the water leaves as a gas.'], solution: ['Light splits water, and its oxygen leaves as bubbles.'] },
];
const given = {};
let id;
let QUESTIONS;
before(async () => {
  const { research, lesson } = await leaf();
  const call = async (name, args) => {
    const result = await client.callTool({ name, arguments: args });
    assert.notEqual(result.isError, true, result.content?.[0]?.text);
    return { args, result };
  };
  id = (await call('save_research', research)).result.structuredContent.research;
  given.lesson = await call('teach', { research: id, lesson });
  given.exam = await call('exam', { research: id, ...(await load('photosynthesis-test')) });
  given.practice = await call('practice', { research: id, title: 'Photosynthesis', problems: PROBLEMS, sources: [1, 2] });
  QUESTIONS = lesson.blocks.flatMap((b) => b.questions ?? b.problems ?? []).map((q) => q.q);
});

// A Friday afternoon in Paris, 16:22 there; so tomorrow is Saturday, at a quarter past four.
const CLOCK = { now: '2026-12-25T15:22:00Z', zone: 'Europe/Paris' };
const SATURDAY = new Date('2026-12-26T15:15:00Z');
const MONDAY = new Date('2026-12-28T15:15:00Z');
const LINKS = { openLinks: {} };
const FILES = { downloadFile: {} };
const WORDS = { message: { text: {} } };
const ALL = { ...LINKS, ...FILES, ...WORDS };
const FULL = { displayMode: 'fullscreen', availableDisplayModes: ['inline', 'fullscreen'] };
const INLINE = { displayMode: 'inline', availableDisplayModes: ['inline'] };
const PHONE = { ...FULL, platform: 'mobile', deviceCapabilities: { touch: true, hover: false } };
// Opens one of them, as from the hosted server unless own says that the research is on this computer alone.
async function show(name, { caps = ALL, context = FULL, size = { width: 1000 }, own = false, change = null } = {}) {
  const host = await openHost(caps, context, { clock: CLOCK, ...size });
  const { args, result } = structuredClone(given[name]);
  assert.equal(result.structuredContent.local, true, 'the server here runs on the student’s computer');
  if (!own) delete result.structuredContent.local;
  change?.(result.structuredContent);
  await host.bridge.sendToolInput({ arguments: args });
  await host.bridge.sendToolResult(result);
  await opened(host.frame);
  return host;
}
const toEnd = async (options = {}, missed = [1, 7]) => {
  const host = await show('lesson', options);
  await walk(host.frame, given.lesson.args.lesson, missed);
  return host;
};
const button = (frame, name) => now(frame).getByRole('button', { name, exact: true });
const beside = (frame) => now(frame).locator('.acts .btn:not([data-primary]):visible').allInnerTexts();
const foot = async (frame) => [await label(frame), ...(await beside(frame))];
const ways = (frame) => now(frame).locator('.ways');
const row = (frame, way) => ways(frame).locator(`[data-way="${way}"]`);
const rows = (frame) => ways(frame).locator('.btn-row').evaluateAll((all) => all.map((x) => [x.querySelector('.t').textContent, x.querySelector('.caption').textContent].join(' | ')));
const says = (frame) => ways(frame).locator('.said').textContent();
const status = (frame, text) => until(() => ways(frame).locator('[role=status]').textContent(), (t) => t === text, text);
const focused = (frame) => frame.evaluate(() => document.activeElement.dataset.way ?? document.activeElement.innerText?.trim());
// Runs what a test does with a page, closes it, and looks that the page had no error.
async function on(host, run) {
  try {
    await run(await host);
    assert.deepEqual((await host).seen.errors, []);
    assert.deepEqual((await host).seen.violations, []);
  } finally {
    await (await host).tab.close();
  }
}
// A chat's answer that comes when the test says so.
const later = () => {
  let answer;
  const promise = new Promise((resolve) => (answer = resolve));
  return { promise, answer };
};
const GOOGLE = 'Press Save in the new tab. On the day, press the link in the event.';
const FAILED = 'It didn’t open. Try it again, or pick another way.';
const back = (missed, more = {}) => ({ topic: 'The two stages of photosynthesis', research: id, missed, ...more });
// The same file but for what is new in each: its name and when it was made.
const same = (ics) => ics.replace(/UID:.*/, 'UID').replace(/DTSTAMP:.*/, 'DTSTAMP');

// ---- When it is offered ------------------------------------------------------------------------------------------------

test('after a miss the main button is Come back tomorrow; with nothing missed, a step still to do, no research or a chat that can do none of it, it is nowhere', { timeout: 240000 }, async () => {
  await on(toEnd(), async ({ frame, seen }) => {
    assert.deepEqual(await foot(frame), ['Come back tomorrow', 'Practise more']);
    assert.equal(await ways(frame).isVisible(), false);
    assert.deepEqual([seen.links, seen.files, seen.messages], [[], [], []], 'nothing goes out by itself');
  });
  await on(toEnd({}, []), async ({ frame }) => assert.deepEqual(await foot(frame), ['Test me', 'Practise more']));
  await on(toEnd({ change: (given) => delete given.research }), async ({ frame }) => assert.deepEqual(await foot(frame), ['Practise more', 'Test me']));
  await on(toEnd({ caps: { updateModelContext: { text: {} } } }), async ({ frame }) => assert.equal(await button(frame, 'Come back tomorrow').count(), 0));
  // Straight to the last card, with a question missed and the others not come to yet.
  await on(show('lesson'), async ({ frame }) => {
    const [first] = given.lesson.args.lesson.blocks.filter((b) => b.questions);
    await now(frame).getByRole('button', { name: 'Test me first' }).click();
    await give(now(frame), first.questions[0], false);
    await press(frame);
    await frame.evaluate(() => document.activeElement?.blur());
    for (let k = 0; k < 20 && (await at(frame)) !== 'step-recap'; k++) await frame.locator('body').press('Alt+ArrowRight');
    assert.equal(await at(frame), 'step-recap');
    assert.notEqual(await label(frame), 'Come back tomorrow');
    assert.equal(await button(frame, 'Come back tomorrow').count(), 0);
  });
});

test('a lesson kept as a file has no way back in it: it does not know its research', { timeout: 60000 }, async () => {
  const { lesson, brief } = structuredClone(given.practice.result.structuredContent);
  const dir = await mkdtemp(join(tmpdir(), 'learn-come-back-'));
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 }, reducedMotion: 'reduce' });
  try {
    const file = join(dir, 'lesson.html');
    await writeFile(file, await buildLesson({ lesson, brief, media: {} }));
    await page.route(/^https?:/, (r) => r.abort());
    await page.goto(pathToFileURL(file).href);
    await page.waitForSelector('html[data-ready]');
    const card = page.locator('.step[data-state="now"]');
    await card.locator('[data-primary]').click();
    for (const q of PROBLEMS) {
      await give(card, q);
      await card.locator('[data-primary]').click();
      await card.locator('[data-primary]').click();
    }
    assert.equal(await card.getAttribute('id'), 'step-recap');
    assert.equal((await card.locator('[data-primary] .go-label').textContent()).trim(), 'Practise more');
    assert.equal(await card.getByRole('button', { name: /^Come back/ }).count(), 0);
  } finally {
    await page.close();
    await rm(dir, { recursive: true, force: true });
  }
});

// ---- Each way ----------------------------------------------------------------------------------------------------------

test('its list says the hour and what each way needs; Google Calendar gets a link filled in, and the page says to press Save, not that a reminder is set', { timeout: 90000 }, async () => {
  await on(toEnd(), async ({ frame, seen }) => {
    await press(frame);
    assert.equal(await ways(frame).locator('.eyebrow').textContent(), 'Remind me Saturday at 4:15 PM');
    assert.deepEqual(await rows(frame), ['Google Calendar | It opens filled in. You press Save.', 'Another calendar | A file to open in Apple, Outlook and others.', 'Ask Claude to remind me | Needs a paid plan, or your calendar connected.']);
    assert.equal(await focused(frame), 'google');
    assert.equal(await label(frame), 'Come back tomorrow');
    assert.match(await now(frame).locator('.acts').innerText(), /Pick one/);
    await row(frame, 'google').click();
    await until(() => ways(frame).locator('.said').count(), Boolean, 'what comes next');
    assert.equal(await says(frame), GOOGLE);
    assert.deepEqual(seen.links, [googleLink(back([QUESTIONS[1], QUESTIONS[7]]), SATURDAY)]);
    const link = new URL(seen.links[0]);
    assert.deepEqual([link.host, link.searchParams.get('text'), link.searchParams.get('dates'), link.searchParams.get('icc')], ['calendar.google.com', '3 review questions in Claude', '20261226T151500Z/20261226T153000Z', 'PRIVATE']);
    assert.ok(link.searchParams.get('details').includes(id));
    assert.deepEqual([seen.files, seen.messages], [[], []]);
    assert.deepEqual(await foot(frame), ['Practise more', 'Test me'], 'the way back was taken');
    assert.equal(await focused(frame), 'Practise more');
    await until(() => frame.locator('#announce').textContent(), (text) => text === GOOGLE, 'the page to say what comes next aloud');
    assert.doesNotMatch(await now(frame).innerText(), /reminder (is|was)? ?set|is saved|we.ll remind/i);
  });
});

test('Another calendar gets the event as a file', { timeout: 90000 }, async () => {
  await on(toEnd(), async ({ frame, seen }) => {
    await press(frame);
    await row(frame, 'file').click();
    await until(() => ways(frame).locator('.said').count(), Boolean, 'what comes next');
    assert.equal(await says(frame), 'Open the file and save the event. On the day, press the link in it.');
    const [file] = seen.files;
    assert.deepEqual([file.uri, file.mimeType], ['file:///review-questions.ics', 'text/calendar']);
    assert.equal(same(file.text), same(calendarFile(back([QUESTIONS[1], QUESTIONS[7]]), SATURDAY, { id: 'x', now: new Date(CLOCK.now) })));
    assert.match(file.text, /\r\nDTSTAMP:20261225T1522\d\dZ\r\n/);
    assert.match(file.text, /\r\nUID:[0-9a-f-]{36}\r\n/);
    assert.deepEqual([seen.links, seen.messages], [[], []]);
  });
});

test('Ask Claude to remind me sends the day, the hour, the time zone and the words; a message that does not go leaves the button as it was', { timeout: 90000 }, async () => {
  await on(toEnd(), async ({ frame, bridge, seen }) => {
    const asked = askClaude(back([QUESTIONS[1], QUESTIONS[7]]), SATURDAY, 'Europe/Paris').replace(/on .*? \(Europe/, 'on Saturday, December 26 at 4:15 PM (Europe');
    const sending = bridge.onmessage;
    bridge.onmessage = async () => ({ isError: true });
    await press(frame);
    await row(frame, 'claude').click();
    await until(() => foot(frame), (f) => f[0] === 'Come back tomorrow', 'the button to come back');
    bridge.onmessage = sending;
    await press(frame);
    await row(frame, 'claude').click();
    await until(() => seen.messages.length, (n) => n === 1, 'the message');
    assert.deepEqual(seen.messages, [asked]);
    await until(() => foot(frame), (f) => f[0] === 'Practise more', 'the foot');
    assert.deepEqual([seen.links, seen.files], [[], []]);
  });
});

test('a message that may not have gone stands under its line to copy; the next message takes the box, and the line says what still holds', { timeout: 90000 }, async () => {
  await on(toEnd(), async ({ frame, bridge, seen }) => {
    const sending = bridge.onmessage;
    bridge.onmessage = async () => ({ isError: true });
    await press(frame);
    await row(frame, 'claude').click();
    await until(() => says(frame), (t) => t === 'If it didn’t reach the chat, you can copy it from here.', 'the line');
    assert.match(await ways(frame).locator('#copy-text').inputValue(), /Europe\/Paris/, 'the words are right under it');
    bridge.onmessage = sending;
    await button(frame, 'Practise more').click();
    await until(() => seen.messages.length, (n) => n === 1, 'the next message');
    assert.equal(await says(frame), 'It may not have reached the chat.');
    assert.equal(await ways(frame).locator('#tutor').count(), 0, 'the box is with the next message');
    assert.equal(await frame.locator('#tutor').isVisible(), true);
    // The list opened over that line takes it away, and the box of the other message stays where it is.
    await press(frame);
    assert.equal(await ways(frame).locator('.said').count(), 0);
    assert.equal(await frame.locator('#tutor').isVisible(), true);
  });
});

test('on the student’s own computer the words name it, and no link opens Claude, as only it has the research', { timeout: 90000 }, async () => {
  await on(toEnd({ own: true }), async ({ frame, seen }) => {
    await press(frame);
    await row(frame, 'google').click();
    await until(() => ways(frame).locator('.said').count(), Boolean, 'what comes next');
    assert.equal(await says(frame), 'Press Save in the new tab. On the day, paste the words in the event into a new chat with Claude on this computer.');
    assert.deepEqual(seen.links, [googleLink(back([QUESTIONS[1], QUESTIONS[7]], { local: true }), SATURDAY)]);
    await button(frame, 'Another way').click();
    await row(frame, 'file').click();
    await until(() => seen.files.length, Boolean, 'the file');
    assert.doesNotMatch(seen.links[0] + seen.files[0].text, /claude\.ai/);
  });
});

test('the surest mistake comes first in the words', { timeout: 60000 }, async () => {
  await on(show('lesson'), async ({ frame, seen }) => {
    await walk(frame, given.lesson.args.lesson, [0, 4], { 0: 'Not sure', 4: 'Sure' });
    await press(frame);
    await row(frame, 'google').click();
    await until(() => seen.links.length, Boolean, 'the link');
    assert.deepEqual(seen.links, [googleLink(back([QUESTIONS[4], QUESTIONS[0]]), SATURDAY)]);
  });
});

test('right, but not sure: nowhere is it said that they missed it, and what they did miss comes before it', { timeout: 180000 }, async () => {
  const sent = async (seen, n) => (await until(() => seen.messages, (all) => all.length === n, `message ${n}`)).at(-1);
  // The chat has the messages alone, so that the first press sends the reminder.
  for (const missed of [[], [7]]) {
    await on(show('lesson', { caps: WORDS }), async ({ frame, seen }) => {
      await walk(frame, given.lesson.args.lesson, missed, { 1: 'Not sure' });
      const first = missed.length > 0;
      assert.deepEqual(await foot(frame), ['Come back tomorrow', 'Practise more']);
      await press(frame);
      const words = await sent(seen, 1);
      assert.ok(words.includes(first ? `Aim at what I missed, "${QUESTIONS[7]}". And at what I got right but wasn't sure of, "${QUESTIONS[1]}"` : `then practice. Aim at what I got right but wasn't sure of, "${QUESTIONS[1]}"`), words);
      await until(() => foot(frame), ([main]) => main === 'Practise more', 'the way back to be taken');
      await until(() => now(frame).locator('.acts').innerText(), (text) => text.includes(first ? 'On what you missed' : 'On what you weren’t sure of'), 'what more practice is on');
      const unsure = 'what I got right but wasn’t sure of. That was step 4, “What happens at night”, question 1, where I answered “The charged ATP”';
      await press(frame);
      const more = await sent(seen, 2);
      assert.ok(more.includes(first ? ` Ask again, on new cases, ${unsure}. ` : `. Aim at ${unsure}. `), more);
      assert.equal(/missed/.test(more), first, more);
      await until(() => now(frame).locator('#tutor-note').textContent(), (text) => /^Check the chat/.test(text), 'the message to be through');
      await frame.locator('#ask-btn').click();
      await now(frame).locator('.ask-list .btn-row').first().click();
      const exam = await sent(seen, 3);
      assert.ok(exam.includes(` Ask again, on new cases, ${unsure}.`), exam);
      assert.equal(/missed/.test(exam), first, exam);
    });
  }
});

test('of five missed, Practise more names first the one still not put right, and the way back the one they were surest of', { timeout: 90000 }, async () => {
  await on(show('lesson'), async ({ frame, seen }) => {
    await walk(frame, given.lesson.args.lesson, [0, 1, 4, 5, 6], { 0: 'Sure', 1: 'Sure', 4: 'Sure', 5: 'Sure' }, [6]);
    assert.equal(await label(frame), 'Come back tomorrow');
    await button(frame, 'Practise more').click();
    await until(() => seen.messages.length, Boolean, 'the message');
    assert.match(seen.messages[0], /missed the first time\. That was step 6, .*?, problem 1, .*?, and missed again in the review\. Also step 2,.*?\. Also .*?\. Also .*?\. And 1 more\./);
    await press(frame);
    await row(frame, 'google').click();
    await until(() => seen.links.length, Boolean, 'the link');
    assert.deepEqual(seen.links, [googleLink(back([0, 1, 4, 5, 6].map((k) => QUESTIONS[k])), SATURDAY)]);
  });
});

// ---- Answers that are no, late, or never --------------------------------------------------------------------------------

test('a link that is turned away or fails keeps the list, says so, and can be tried again', { timeout: 90000 }, async () => {
  await on(toEnd(), async ({ frame, bridge, seen }) => {
    const opens = bridge.onopenlink;
    await press(frame);
    bridge.onopenlink = async () => ({ isError: true });
    await row(frame, 'google').click();
    await status(frame, FAILED);
    assert.deepEqual(await foot(frame), ['Come back tomorrow', 'Practise more']);
    bridge.ondownloadfile = async () => {
      throw new Error('no');
    };
    await row(frame, 'file').click();
    await status(frame, FAILED);
    bridge.onopenlink = opens;
    await row(frame, 'google').click();
    await until(() => ways(frame).locator('.said').count(), Boolean, 'what comes next');
    assert.equal(seen.links.length, 1);
  });
});

test('Claude’s own question may stand for minutes: a second press asks nothing twice, and a late yes counts', { timeout: 90000 }, async () => {
  await on(toEnd(), async ({ tab, frame, bridge }) => {
    const { promise, answer } = later();
    let asked = 0;
    bridge.onopenlink = async () => (asked++, promise);
    await press(frame);
    await row(frame, 'google').click();
    await status(frame, 'Allow it if Claude asks.');
    await row(frame, 'google').click();
    await tab.clock.runFor(5 * 60 * 1000);
    await status(frame, 'Allow it if Claude asks.');
    assert.equal(asked, 1);
    answer({});
    await until(() => ways(frame).locator('.said').count(), Boolean, 'what comes next');
    assert.equal(await says(frame), GOOGLE);
  });
});

test('another way taken meanwhile: the late answer of the first changes nothing', { timeout: 90000 }, async () => {
  for (const late of [{}, { isError: true }]) {
    await on(toEnd(), async ({ frame, bridge }) => {
      const { promise, answer } = later();
      bridge.onopenlink = async () => promise;
      await press(frame);
      await row(frame, 'google').click();
      await status(frame, 'Allow it if Claude asks.');
      await row(frame, 'file').click();
      await until(() => ways(frame).locator('.said').count(), Boolean, 'what comes next');
      const was = await now(frame).innerText();
      answer(late);
      await new Promise((r) => setTimeout(r, 300));
      assert.equal(await now(frame).innerText(), was);
      assert.match(was, /Open the file and save the event/);
    });
  }
});

const SENDING = 'Sending to the chat…';
const CHECK = 'Check the chat. Send it there if Claude asks.';
const shows = (frame, text) => until(() => ways(frame).innerText(), (all) => all.includes(text), text);
const claudeWaits = async (frame, bridge) => {
  const { promise, answer } = later();
  bridge.onmessage = async () => promise;
  await press(frame);
  await row(frame, 'claude').click();
  await shows(frame, SENDING);
  return answer;
};

test('a slow message, with the list opened again: what became of it reaches the card, and stays once the list is closed', { timeout: 120000 }, async () => {
  for (const early of [false, true]) {
    await on(toEnd(), async ({ frame, bridge }) => {
      const answer = await claudeWaits(frame, bridge);
      await button(frame, 'Another way').click();
      await shows(frame, SENDING);
      if (early) await frame.locator(':focus').press('Escape');
      answer({});
      await shows(frame, CHECK);
      if (!early) {
        assert.equal((await rows(frame)).length, 3, 'the list stays open');
        await frame.locator(':focus').press('Escape');
      }
      assert.equal(await says(frame), CHECK);
      assert.doesNotMatch(await now(frame).innerText(), /Sending/);
      assert.deepEqual(await foot(frame), ['Practise more', 'Test me']);
    });
  }
});

test('a slow message that does not go, after a link that failed: nothing went through, so Come back tomorrow is the main button again', { timeout: 90000 }, async () => {
  await on(toEnd(), async ({ frame, bridge }) => {
    const answer = await claudeWaits(frame, bridge);
    await button(frame, 'Another way').click();
    bridge.onopenlink = async () => ({ isError: true });
    await row(frame, 'google').click();
    await status(frame, FAILED);
    assert.deepEqual(await foot(frame), ['Practise more', 'Test me'], 'the message may still go');
    answer({ isError: true });
    await until(() => foot(frame), (f) => f[0] === 'Come back tomorrow', 'the button to come back');
    assert.doesNotMatch(await now(frame).innerText(), /Sending/);
    await row(frame, 'google').press('Escape');
    assert.equal(await ways(frame).isVisible(), false);
    assert.deepEqual(await foot(frame), ['Come back tomorrow', 'Practise more']);
  });
});

test('while another message is on its way nothing is sent: the list comes back and says so, until that one is through', { timeout: 90000 }, async () => {
  await on(toEnd(), async ({ frame, bridge, seen }) => {
    const takes = bridge.onmessage;
    const { promise, answer } = later();
    bridge.onmessage = async () => promise;
    await button(frame, 'Practise more').click();
    await press(frame);
    await row(frame, 'claude').click();
    await shows(frame, 'Your last message is still on its way to the chat. Try again in a moment.');
    assert.equal((await rows(frame)).length, 3);
    assert.equal(await focused(frame), 'claude');
    assert.deepEqual(await foot(frame), ['Come back tomorrow', 'Practise more']);
    answer({});
    await until(() => ways(frame).innerText(), (all) => !all.includes('on its way'), 'the line to go');
    bridge.onmessage = takes;
    await row(frame, 'claude').click();
    await shows(frame, CHECK);
    assert.equal(seen.messages.length, 1);
    assert.match(seen.messages[0], /^Please remind me on /);
    assert.deepEqual(await foot(frame), ['Practise more', 'Test me']);
  });
});

test('a slow link or file, with the list closed or another way failed meanwhile: a yes shows what comes next, a no is there when the list opens again', { timeout: 180000 }, async () => {
  for (const [way, handler, then] of [['google', 'onopenlink', GOOGLE], ['file', 'ondownloadfile', 'Open the file and save the event. On the day, press the link in it.']]) {
    await on(toEnd(), async ({ frame, bridge }) => {
      let slow = later();
      bridge.onopenlink = bridge.ondownloadfile = async () => ({ isError: true });
      bridge[handler] = async () => slow.promise;
      await press(frame);
      await row(frame, way).click();
      await status(frame, 'Allow it if Claude asks.');
      await frame.locator(':focus').press('Escape');
      assert.deepEqual(await foot(frame), ['Come back tomorrow', 'Practise more']);
      slow.answer({ isError: true });
      await new Promise((r) => setTimeout(r, 300));
      assert.equal(await ways(frame).isVisible(), false);
      await press(frame);
      await status(frame, FAILED);
      slow = later();
      await row(frame, way).click();
      await status(frame, 'Allow it if Claude asks.');
      await row(frame, way === 'google' ? 'file' : 'google').click();
      await status(frame, FAILED);
      slow.answer({});
      await until(() => ways(frame).locator('.said').count(), Boolean, 'what comes next');
      assert.equal(await says(frame), then);
      assert.deepEqual(await foot(frame), ['Practise more', 'Test me']);
    });
  }
});

test('started over while a link and a message wait: their late answers change nothing, and the way back is offered afresh', { timeout: 120000 }, async () => {
  await on(toEnd(), async ({ frame, bridge }) => {
    const link = later();
    bridge.onopenlink = async () => link.promise;
    await press(frame);
    await row(frame, 'google').click();
    await status(frame, 'Allow it if Claude asks.');
    await frame.locator(':focus').press('Escape');
    const answer = await claudeWaits(frame, bridge);
    await frame.locator('#settings-btn').click();
    await frame.locator('#restart').getByRole('button', { name: 'Start over' }).click();
    await frame.locator('#restart').getByRole('button', { name: 'Clear and start again' }).click();
    await until(() => at(frame), (name) => name === 'step-goal', 'the opening card');
    link.answer({});
    answer({});
    await walk(frame, given.lesson.args.lesson, [1]);
    assert.equal(await ways(frame).isVisible(), false);
    assert.deepEqual(await foot(frame), ['Come back tomorrow', 'Practise more']);
    await press(frame);
    assert.equal((await rows(frame)).length, 3);
  });
});

test('a second press on Ask Claude while the first waits says to allow it, and sends nothing twice', { timeout: 60000 }, async () => {
  await on(toEnd(), async ({ frame, bridge }) => {
    const { promise, answer } = later();
    let asked = 0;
    bridge.onmessage = async () => (asked++, promise);
    await press(frame);
    await row(frame, 'claude').click();
    await button(frame, 'Another way').click();
    await row(frame, 'claude').click();
    await status(frame, 'Allow it if Claude asks.');
    answer({});
    await shows(frame, CHECK);
    await status(frame, '');
    assert.equal(asked, 1);
  });
});

test('a list left open past its hour works it out again: it shows the new one, and the event has it', { timeout: 60000 }, async () => {
  await on(toEnd(), async ({ tab, frame, bridge, seen }) => {
    await press(frame);
    await tab.clock.fastForward(26 * 60 * 60 * 1000); // Saturday, 18:22 or so
    const { promise, answer } = later();
    const opens = bridge.onopenlink;
    bridge.onopenlink = async (p) => (await opens(p), promise);
    await row(frame, 'google').click();
    await status(frame, 'Allow it if Claude asks.');
    assert.equal(await ways(frame).locator('.eyebrow').textContent(), 'Remind me Sunday at 6:15 PM');
    await until(() => seen.links.length, Boolean, 'the link');
    assert.deepEqual(seen.links, [googleLink(back([QUESTIONS[1], QUESTIONS[7]]), new Date('2026-12-27T17:15:00Z'))]);
    answer({});
    await until(() => ways(frame).locator('.said').count(), Boolean, 'what comes next');
    assert.equal(await ways(frame).locator('.eyebrow').textContent(), 'Remind me Sunday at 6:15 PM');
  });
});

// ---- Chats that differ -------------------------------------------------------------------------------------------------

test('on a phone one press asks Claude, who has a way on every plan there; Another way has the rest', { timeout: 90000 }, async () => {
  await on(toEnd({ context: PHONE, size: { width: 390, touch: true } }), async ({ frame, seen }) => {
    await press(frame);
    await until(() => seen.messages.length, (n) => n === 1, 'the message');
    assert.match(seen.messages[0], /^Please remind me on Saturday, December 26 at 4:15 PM \(Europe\/Paris\)/);
    await until(() => foot(frame), (f) => f[0] === 'Practise more', 'the foot');
    await button(frame, 'Another way').click();
    assert.deepEqual((await rows(frame)).slice(2), ['Ask Claude to remind me | A reminder or a calendar event.'], 'on every plan there');
    assert.equal((await rows(frame)).length, 3);
    await row(frame, 'google').click();
    await until(() => seen.links.length, (n) => n === 1, 'the link');
    assert.equal(seen.messages.length, 1);
  });
});

test('a chat with one way takes it at once: only messages, only links, only files', { timeout: 180000 }, async () => {
  for (const [caps, what] of [[WORDS, 'messages'], [LINKS, 'links'], [FILES, 'files']]) {
    await on(toEnd({ caps }), async ({ frame, seen }) => {
      await press(frame);
      await until(() => seen[what].length, (n) => n === 1, what);
      await until(() => ways(frame).locator('.said').count(), Boolean, 'what comes next');
      assert.equal(await button(frame, 'Another way').count(), 0);
      assert.equal(await button(frame, 'Come back tomorrow').count(), 0);
    });
  }
  await on(toEnd({ caps: { ...LINKS, ...FILES } }), async ({ frame }) => {
    await press(frame);
    assert.deepEqual((await rows(frame)).map((r) => r.split(' | ')[0]), ['Google Calendar', 'Another calendar']);
  });
});

// ---- The list ----------------------------------------------------------------------------------------------------------

test('by the keyboard: Enter opens it and takes the first; Esc closes it and stays on the card; Ask closes it; Another way brings it back', { timeout: 90000 }, async () => {
  await on(toEnd(), async ({ frame, seen }) => {
    await primary(frame).focus();
    await frame.locator(':focus').press('Enter');
    assert.equal(await focused(frame), 'google');
    await frame.locator(':focus').press('Escape');
    assert.equal(await ways(frame).isVisible(), false);
    assert.equal(await at(frame), 'step-recap');
    assert.equal(await focused(frame), 'Come back tomorrow');
    assert.deepEqual(seen.modes, [], 'and still in full screen');
    await frame.locator(':focus').press('Enter');
    await frame.locator('.ask:visible, #ask:visible').first().click();
    assert.equal(await ways(frame).isVisible(), false, 'one list at a time');
    await frame.locator(':focus').press('Escape');
    await press(frame);
    await row(frame, 'google').press('Enter');
    await until(() => ways(frame).locator('.said').count(), Boolean, 'what comes next');
    await button(frame, 'Another way').press('Enter');
    assert.equal(await focused(frame), 'google');
    await frame.locator(':focus').press('Escape');
    assert.equal(await says(frame), GOOGLE, 'what they took still stands');
  });
});

// ---- Practice, tests, and the whole lesson -------------------------------------------------------------------------------

test('a set of practice problems all right is for three days from now, and names no question', { timeout: 60000 }, async () => {
  await on(show('practice'), async ({ frame, seen }) => {
    await press(frame);
    for (const q of PROBLEMS) {
      await give(now(frame), q);
      await press(frame);
      await press(frame);
    }
    assert.deepEqual(await foot(frame), ['Come back in 3 days', 'Practise more']);
    await press(frame);
    assert.equal(await ways(frame).locator('.eyebrow').textContent(), 'Remind me Monday at 4:15 PM');
    await row(frame, 'google').click();
    await until(() => seen.links.length, Boolean, 'the link');
    assert.deepEqual(seen.links, [googleLink(back([], { topic: 'Photosynthesis' }), MONDAY)]);
    assert.doesNotMatch(new URL(seen.links[0]).searchParams.get('details'), /what I missed/);
  });
});

test('after a test: once the answers were looked at, Come back tomorrow stands beside Teach me, with what was missed or is to decide; with all right it is not there', { timeout: 120000 }, async () => {
  const { questions } = given.exam.args;
  await on(show('exam'), async ({ frame, seen }) => {
    await press(frame);
    for (const [k, q] of questions.entries()) {
      if (k === 3) await now(frame).locator('.answer').fill('stroma fluid');
      else await give(now(frame), q, k !== 6);
      await press(frame);
    }
    await press(frame);
    assert.equal(await label(frame), 'See the 2 answers');
    assert.equal(await button(frame, 'Come back tomorrow').count(), 0, 'the answers first');
    for (let k = 0; k < 3; k++) await press(frame);
    assert.equal(await at(frame), 'step-results');
    assert.match(await label(frame), /^Teach me/);
    assert.deepEqual(await beside(frame), ['Come back tomorrow']);
    await button(frame, 'Come back tomorrow').click();
    await row(frame, 'google').click();
    await until(() => seen.links.length, Boolean, 'the link');
    const topic = given.exam.result.structuredContent.lesson.topic;
    assert.deepEqual(seen.links, [googleLink(back([questions[6].q], { topic, unchecked: [questions[3].q] }), SATURDAY)], 'the mistake first, then the one to decide, which is no mistake');
    await until(() => ways(frame).locator('.said').count(), Boolean, 'what comes next');
    assert.equal(await says(frame), GOOGLE);
    assert.match(await label(frame), /^Teach me/);
    assert.equal(await button(frame, 'Come back tomorrow').count(), 0);
  });
  await on(show('exam'), async ({ frame }) => {
    await press(frame);
    for (const q of questions) {
      await give(now(frame), q);
      await press(frame);
    }
    await press(frame);
    assert.equal(await at(frame), 'step-results');
    assert.equal(await frame.getByRole('button', { name: 'Come back tomorrow' }).count(), 0);
  });
});

test('once an answer to decide is counted as right and nothing is left to come back for, Another way is gone, and what they took still stands', { timeout: 90000 }, async () => {
  await on(show('exam'), async ({ frame }) => {
    await press(frame);
    for (const [k, q] of given.exam.args.questions.entries()) {
      if (k === 3) await now(frame).locator('.answer').fill('stroma fluid');
      else await give(now(frame), q);
      await press(frame);
    }
    await press(frame);
    await press(frame);
    await press(frame);
    await button(frame, 'Come back tomorrow').click();
    await row(frame, 'google').click();
    await until(() => ways(frame).locator('.said').count(), Boolean, 'what comes next');
    assert.equal(await button(frame, 'Another way').count(), 1);
    await frame.evaluate(() => document.activeElement?.blur());
    while ((await at(frame)) !== 'step-question-4') await frame.locator('body').press('Alt+ArrowLeft');
    await button(frame, 'Mine means the same').click();
    await press(frame);
    assert.equal(await at(frame), 'step-results');
    assert.equal(await says(frame), GOOGLE);
    assert.equal(await button(frame, 'Another way').count(), 0);
    assert.equal(await button(frame, 'Come back tomorrow').count(), 0);
  });
});

test('the whole lesson on one page has it at its end too', { timeout: 90000 }, async () => {
  await on(toEnd(), async ({ frame, seen }) => {
    await frame.locator('#settings-btn').click();
    await frame.locator('#settings label.seg', { hasText: 'Whole lesson' }).click();
    await frame.locator('#settings-btn').click();
    await steady(frame);
    const card = frame.locator('#step-recap');
    await card.getByRole('button', { name: 'Come back tomorrow', exact: true }).click();
    await card.locator('[data-way="google"]').click();
    await until(() => seen.links.length, (n) => n === 1, 'the link');
    await until(() => card.locator('.said').count(), Boolean, 'what comes next');
    assert.equal(await card.locator('.said').textContent(), GOOGLE);
  });
});

// ---- How it looks ------------------------------------------------------------------------------------------------------

for (const theme of ['light', 'dark']) {
  test(`in Claude’s ${theme} look, from 320 to 1280 wide and inline, nothing sticks out, is cut or is hard to read`, { timeout: 180000 }, async () => {
    for (const context of [FULL, INLINE]) {
      await on(toEnd({ context: { ...context, ...claude(theme) }, size: { width: 1280 } }), async ({ tab, frame }) => {
        await paintChat(tab, theme);
        const look = async (what, tall = 0) => {
          for (const width of context === INLINE ? [717, 320] : [320, 390, 620, 717, 1280]) {
            await setWidth(tab, frame, width);
            const box = await ways(frame).evaluate((node) => {
              const card = node.closest('.cell').getBoundingClientRect();
              // The words themselves, which can go past the box they are in.
              const texts = [];
              for (const walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT); walk.nextNode(); ) {
                const range = document.createRange();
                range.selectNodeContents(walk.currentNode);
                const inside = walk.currentNode.parentElement.closest('.btn-row, .btn, .ways').getBoundingClientRect();
                for (const r of range.getClientRects()) if (r.width && (r.left < inside.left - 0.5 || r.right > inside.right + 0.5)) texts.push(walk.currentNode.data);
              }
              const parts = [...node.querySelectorAll('*')].filter((x) => x.getClientRects().length);
              return {
                texts,
                wide: document.documentElement.scrollWidth - innerWidth,
                out: parts.filter((x) => x.getBoundingClientRect().left < card.left - 0.5 || x.getBoundingClientRect().right > card.right + 0.5).length,
                cut: parts.filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).overflowX !== 'visible').length,
                low: [...node.querySelectorAll('button')].map((x) => x.getBoundingClientRect().height),
              };
            });
            assert.ok(box.wide <= 0, `${what} at ${width}: ${box.wide}px too wide`);
            assert.deepEqual(box.texts, [], `${what} at ${width}: words out of their box`);
            assert.deepEqual([box.out, box.cut], [0, 0], `${what} at ${width}`);
            assert.ok(box.low.length && box.low.every((h) => h >= tall), `${what} at ${width}: ${box.low}`);
          }
          const { low, texts } = await lowContrast(frame, '#step-recap', CHATS[theme]);
          assert.ok(texts > 5);
          assert.deepEqual(low, [], what);
        };
        await press(frame);
        await look('the list', 44);
        await row(frame, 'google').click();
        await until(() => ways(frame).locator('.said').count(), Boolean, 'what comes next');
        await look('what comes next', 24);
      });
    }
  });
}
