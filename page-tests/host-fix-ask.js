// node --test page-tests/host-fix-ask.js
//
// Ask's list asks what helps at that moment and gives nothing away, every message says what the student really did,
// and the list behaves like a small menu: a second press on Ask closes it, Enter or Space opens it on its first
// question, the arrows move through it, Enter sends the one the keyboard is on, Esc and the keyboard leaving it close
// it, a tap outside it only closes it, and a letter pressed in it picks no answer. Presses are tried as Chromium makes
// them and as WebKit does (Safari, Claude's iPhone app).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { useHost, results, load, openHost as open, until, now, label, press, opened, shoot, at, steady, SHOTS, checkAs } from './harness.js';
import { trace } from '../src/engines/algorithms.js';
import { PYTHON } from '../src/page/python.js';

useHost();

// The stand-in host, failing fast when something the test waits for never shows.
async function openHost(...args) {
  const host = await open(...args);
  host.tab.setDefaultTimeout(10000);
  return host;
}

const BOTH = { message: { text: {} }, updateModelContext: { text: {} } };
const CHECK = 'Check the chat: send it there if Claude asks.';
const NAME = 'Ask about this step';
const FOOT = 'The answer comes in the chat. Ask anything else there.';
const HINT = 'Can you give me a hint?';
const SAY = 'Can you say the question another way?';
const NEEDED = 'Which idea do I need here?';
const IDEA = 'Can you explain the idea behind this?';
const WHY_HINT = 'Can you give me a hint about why it’s right?';

// Claude's look: the style variables its design guidelines list, each as [light, dark], passed as Claude passes them.
const TOKENS = {
  '--color-background-primary': ['#FFFFFF', '#30302E'],
  '--color-background-secondary': ['#F5F4ED', '#262624'],
  '--color-background-tertiary': ['#FAF9F5', '#141413'],
  '--color-text-primary': ['#141413', '#FAF9F5'],
  '--color-text-secondary': ['#3D3D3A', '#C2C0B6'],
  '--color-text-tertiary': ['#73726C', '#9C9A92'],
  '--color-border-primary': ['rgba(31, 30, 29, 0.4)', 'rgba(222, 220, 209, 0.4)'],
  '--color-border-secondary': ['rgba(31, 30, 29, 0.3)', 'rgba(222, 220, 209, 0.3)'],
  '--color-border-tertiary': ['rgba(31, 30, 29, 0.15)', 'rgba(222, 220, 209, 0.15)'],
  '--color-ring-primary': ['rgba(20, 20, 19, 0.7)', 'rgba(250, 249, 245, 0.7)'],
};
const claude = (theme) => ({ theme, styles: { variables: Object.fromEntries(Object.entries(TOKENS).map(([k, [light, dark]]) => [k, `light-dark(${light}, ${dark})`])) } });
const INLINE = { displayMode: 'inline', availableDisplayModes: ['inline'] };
const PHONE = { ...INLINE, ...claude('dark'), platform: 'mobile', deviceCapabilities: { touch: true, hover: false } };
// The chat around the frame, which the page lets show through: painted, so a screenshot shows the lesson as it sits.
const inChat = (tab, theme) => tab.evaluate((bg) => (document.body.style.background = bg), { dark: '#181818', light: '#FAF9F5' }[theme]);

const teach = async (bridge, name = 'quicksort') => {
  await bridge.sendToolInput({ arguments: results[name].args });
  await bridge.sendToolResult(results[name].result);
};
// The structured content of an example the harness does not teach, as teach would send it (no photos).
async function taught(name) {
  const ex = await load(name);
  const r = ex.research;
  return { content: [{ type: 'text', text: `Lesson: ${ex.lesson.topic}` }], structuredContent: { brief: { topic: r.topic, kind: r.kind, sources: r.sources, references: r.references ?? [], safety: r.safety ?? [] }, lesson: ex.lesson, media: {} } };
}
const quick = () => structuredClone(results.quicksort.result.structuredContent.lesson);
const withLesson = (lesson, name = 'quicksort') => ({ ...results[name].result, structuredContent: { ...results[name].result.structuredContent, lesson } });

// Gives the frame Python from a local copy in place of the CDN: Pyodide's files, as page-tests/python.js gets them (from
// npm the first time). No module worker starts in this frame, so Python starts on the page itself, and a press waits for
// it: on a busy machine, longer than this file waits for anything else.
async function servePython(tab) {
  tab.setDefaultTimeout(60000);
  const dir = join(fileURLToPath(new URL('../', import.meta.url)), 'node_modules', '.cache', `pyodide-${PYTHON.base.match(/pyodide@([^/]+)\//)[1]}`);
  const pkg = join(dir, 'package');
  if (!existsSync(join(pkg, 'pyodide.mjs'))) {
    mkdirSync(dir, { recursive: true });
    execFileSync('npm', ['pack', `pyodide@${PYTHON.base.match(/pyodide@([^/]+)\//)[1]}`, '--silent'], { cwd: dir, shell: process.platform === 'win32' });
    execFileSync('tar', ['-xzf', readdirSync(dir).find((f) => f.endsWith('.tgz'))], { cwd: dir });
  }
  const TYPES = { mjs: 'text/javascript', js: 'text/javascript', wasm: 'application/wasm', json: 'application/json', zip: 'application/zip' };
  await tab.context().route(/cdn\.jsdelivr\.net\/npm\/pyodide@[^/]+\//, async (route) => {
    const file = new URL(route.request().url()).pathname.split('/').pop();
    const headers = { 'access-control-allow-origin': '*' };
    try {
      await route.fulfill({ body: await readFile(join(pkg, file)), contentType: TYPES[file.split('.').pop()] ?? 'application/octet-stream', headers });
    } catch {
      await route.fulfill({ status: 404, headers });
    }
  });
}

// A picture of the page (shoot) once the chat has sized the frame to all the page shows, as host-ask.js waits for it:
// one taken sooner is cut short. What the page shows ends at the bottom of its last part, plus the column's padding.
async function picture(tab, frame, seen, name) {
  if (!SHOTS) return;
  const content = () =>
    frame.evaluate(() => {
      const nb = document.getElementById('nb');
      const bottom = Math.max(...[...nb.children].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect().bottom));
      return Math.ceil(bottom + scrollY + parseFloat(getComputedStyle(nb).paddingBottom));
    });
  await until(async () => ({ asked: seen.sizes.at(-1), shows: await content() }), ({ asked, shows }) => Math.abs(asked - shows) <= 4, 'the page to ask for its height');
  await until(async () => (await tab.locator('#f').boundingBox()).height, (h) => h === seen.sizes.at(-1), 'the frame to follow');
  await shoot(tab, frame, name);
}

// The open card's list of questions, its questions as the student reads them, and Ask.
const list = (frame) => now(frame).locator('.ask-list');
const questions = (frame) => list(frame).locator('button > span:first-child').allTextContents();
const askButton = (frame) => frame.locator('#ask-btn');
// Presses Ask on the open card and gives the questions its list shows.
async function ask(frame) {
  await askButton(frame).click();
  await list(frame).waitFor();
  return questions(frame);
}
// Presses a button that sends a message and gives the one message it sent, once the page has said that it went (by
// the button: the tutor's note, or the recap's own).
async function sent(frame, seen, button) {
  const before = seen.messages.length;
  await button.click();
  await until(() => seen.messages.length, (n) => n === before + 1, 'the message');
  await until(() => frame.evaluate((check) => [...document.querySelectorAll('#tutor-note, .step[data-state="now"] .small-note')].some((n) => n.textContent === check), CHECK), Boolean, 'the note that it went');
  assert.equal(seen.messages.length, before + 1, 'one press, one message');
  return seen.messages.at(-1);
}
// Taps a question in the open list and gives the one message it sent.
async function tap(frame, seen, words) {
  const m = await sent(frame, seen, list(frame).getByRole('button', { name: words, exact: true }));
  assert.ok(await list(frame).isHidden(), 'the list closes');
  return m;
}
// How a message from a step starts.
const from = (k, n, block, topic) => `I’m on step ${k} of ${n}, “${block.title}”, in the lesson “${topic}”.`;
// Where the keyboard is: Ask, a question of the open list by its place, or what else.
const focused = (frame) =>
  frame.evaluate(() => {
    const e = document.activeElement;
    if (e.classList.contains('ask')) return 'Ask';
    if (e.closest('.ask-list')) return `question ${[...e.closest('.ask-list').querySelectorAll('button')].indexOf(e) + 1}`;
    return e === document.body ? 'nothing' : `${e.tagName.toLowerCase()}${e.className ? `.${e.className.split(' ')[0]}` : ''}`;
  });
// The answer picked on the open card, by its place; -1 for none.
const picked = (frame) => now(frame).locator('.opt input').evaluateAll((all) => all.findIndex((r) => r.checked));
// To step k (0 is the goal), as a student would: its number, else (one the strip leaves out beside a short card in the
// chat) its row in the outline, opened for it.
async function toStep(frame, k) {
  const number = frame.locator('#chips .chip').nth(k);
  if (await number.isVisible()) return number.click();
  await frame.locator('#map-btn').click();
  await frame.locator('#map-list .map-row').nth(k).click();
}
const toRecap = (frame) => toStep(frame, -1);

test('decisions: a second press on Ask closes its list; Enter or Space on Ask opens it on the first question; the arrows move through it; Enter sends the one the keyboard is on; Esc closes it and gives the keyboard back to Ask', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    const { topic, blocks } = results.quicksort.result.structuredContent.lesson;
    const [idea] = blocks;
    await teach(bridge);
    await opened(frame);
    await press(frame);
    const button = askButton(frame);

    // A press opens the list, a second closes it, and nothing is sent.
    assert.equal((await ask(frame)).length, 4);
    assert.equal(await button.getAttribute('aria-expanded'), 'true');
    await button.click();
    assert.ok(await list(frame).isHidden(), 'a second press closes the list');
    assert.equal(await button.getAttribute('aria-expanded'), 'false');
    assert.equal(await focused(frame), 'Ask');
    assert.deepEqual(seen.messages, []);

    // By keyboard: Enter on Ask opens it on its first question. Ask belongs with its list: back on Ask, the list stays
    // open, and Enter there closes it.
    await button.focus();
    await tab.keyboard.press('Enter');
    await list(frame).waitFor();
    assert.equal(await focused(frame), 'question 1');
    await tab.keyboard.press('Shift+Tab');
    assert.equal(await focused(frame), 'Ask');
    assert.ok(await list(frame).isVisible(), 'the keyboard on Ask keeps the list open');
    await tab.keyboard.press('Enter');
    assert.ok(await list(frame).isHidden(), 'Enter on Ask again closes it');
    assert.equal(await focused(frame), 'Ask');
    assert.deepEqual(seen.messages, []);

    // Space opens it too. The arrows move through the questions, round from the last to the first, and Home and End
    // go to the ends. Enter sends the one the keyboard is on.
    await tab.keyboard.press(' ');
    await list(frame).waitFor();
    assert.equal(await focused(frame), 'question 1');
    await tab.keyboard.press('ArrowDown');
    assert.equal(await focused(frame), 'question 2');
    await tab.keyboard.press('End');
    assert.equal(await focused(frame), 'question 4');
    await tab.keyboard.press('ArrowDown');
    assert.equal(await focused(frame), 'question 1', 'round to the first');
    await tab.keyboard.press('ArrowUp');
    assert.equal(await focused(frame), 'question 4', 'and back to the last');
    await tab.keyboard.press('Home');
    assert.equal(await focused(frame), 'question 1');
    await tab.keyboard.press('ArrowDown');
    const second = (await questions(frame))[1];
    await tab.keyboard.press('Enter');
    await until(() => seen.messages, (m) => m.length === 1, 'the question the keyboard was on');
    assert.equal(seen.messages[0], `${from(1, blocks.length, idea, topic)} ${second}`);
    assert.ok(await list(frame).isHidden());
    assert.equal(await focused(frame), 'Ask', 'the keyboard goes back to Ask');
    await until(() => frame.locator('#tutor-note').textContent(), (t) => t === CHECK, 'the note');

    // Esc closes it and gives the keyboard back to Ask.
    await tab.keyboard.press('Enter');
    await list(frame).waitFor();
    await tab.keyboard.press('Tab');
    assert.equal(await focused(frame), 'question 2');
    await tab.keyboard.press('Escape');
    assert.ok(await list(frame).isHidden(), 'Esc closes it');
    assert.equal(await focused(frame), 'Ask');

    // Enter held down on Ask opens the list once; held down on Ask with the list open, it closes it once. Nothing is
    // sent either way.
    for (const shown of [true, false]) {
      if (!shown) await tab.keyboard.press('Shift+Tab');
      await tab.keyboard.down('Enter');
      await tab.keyboard.down('Enter');
      await tab.keyboard.down('Enter');
      await tab.keyboard.up('Enter');
      assert.equal(await list(frame).isVisible(), shown, `held down, Enter ${shown ? 'opens' : 'closes'} the list once`);
      assert.equal(await focused(frame), shown ? 'question 1' : 'Ask');
    }
    assert.equal(seen.messages.length, 1, 'nothing more was sent');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('keys-14: the list closes when the keyboard leaves it, forward or back, as a tap outside closes it', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    const { blocks } = results.quicksort.result.structuredContent.lesson;
    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    const q = blocks[quiz].questions[0];
    await teach(bridge);
    await opened(frame);
    await press(frame);
    await toStep(frame, quiz + 1);
    // After a miss, as the finder had it.
    await now(frame).locator('.opt').nth(q.answer === 0 ? 1 : 0).click();
    await press(frame);
    assert.match(await now(frame).locator('.band').textContent(), /^Not quite/);

    await askButton(frame).focus();
    await tab.keyboard.press('Enter');
    await list(frame).waitFor();
    const n = (await questions(frame)).length;
    for (let k = 1; k < n; k++) await tab.keyboard.press('Tab');
    assert.equal(await focused(frame), `question ${n}`);
    assert.ok(await list(frame).isVisible(), 'open while the keyboard is in it');
    await tab.keyboard.press('Tab');
    assert.ok(await list(frame).isHidden(), 'Tab past the last question closes it');
    assert.equal(await askButton(frame).getAttribute('aria-expanded'), 'false');
    assert.doesNotMatch(await focused(frame), /^(Ask|question|nothing)/, 'the keyboard goes on where Tab took it');

    // Back: from the first question to Ask keeps it open; once more, out of the card, closes it.
    await askButton(frame).focus();
    await tab.keyboard.press('Enter');
    await list(frame).waitFor();
    await tab.keyboard.press('Shift+Tab');
    assert.equal(await focused(frame), 'Ask');
    assert.ok(await list(frame).isVisible());
    await tab.keyboard.press('Shift+Tab');
    assert.ok(await list(frame).isHidden(), 'Shift+Tab out of Ask closes it');
    assert.deepEqual(seen.messages, []);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('keys-2: a letter pressed in the open list picks no answer: the answer, the keyboard and the list stay, and Enter sends the question', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    const { topic, blocks } = results.quicksort.result.structuredContent.lesson;
    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    const check = blocks[quiz];
    await teach(bridge);
    await opened(frame);
    await press(frame);
    await toStep(frame, quiz + 1);
    await now(frame).locator('.opt').nth(0).click();
    assert.equal(await picked(frame), 0);

    await askButton(frame).focus();
    await tab.keyboard.press('Enter');
    await list(frame).waitFor();
    for (const key of ['c', 'B', 'd']) {
      await tab.keyboard.press(key);
      assert.equal(await picked(frame), 0, `${key} in the list picks no answer`);
      assert.equal(await focused(frame), 'question 1', 'the keyboard stays in the list');
      assert.ok(await list(frame).isVisible(), 'and the list stays open');
    }
    // On Ask, with its list open, the same.
    await tab.keyboard.press('Shift+Tab');
    await tab.keyboard.press('c');
    assert.equal(await picked(frame), 0);
    assert.equal(await focused(frame), 'Ask');
    assert.ok(await list(frame).isVisible());
    // Enter on the first question sends it, and checks nothing.
    await tab.keyboard.press('Tab');
    await tab.keyboard.press('Enter');
    await until(() => seen.messages, (m) => m.length === 1, 'the question');
    assert.equal(seen.messages[0], `${from(quiz + 1, blocks.length, check, topic)} The question: “${check.questions[0].q}” I haven’t answered it yet. ${HINT}`);
    assert.ok(await now(frame).locator('.band').isHidden(), 'nothing was checked');
    // With the list closed, a letter picks an answer again, from the card. On Ask, which has the keyboard, it does
    // nothing: a key pressed on a button is for that button only.
    await tab.keyboard.press('c');
    assert.deepEqual([await picked(frame), await focused(frame)], [0, 'Ask']);
    await now(frame).locator('.opt input').nth(0).focus();
    await tab.keyboard.press('c');
    assert.equal(await picked(frame), 2);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('the Enter mark: while the list is open, the card’s main button hides its own, and no question has one: Enter sends the one with the focus ring', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH, { ...INLINE, ...claude('dark') });
  try {
    await inChat(tab, 'dark');
    const { blocks } = results.quicksort.result.structuredContent.lesson;
    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    await teach(bridge);
    await opened(frame);
    await press(frame);
    await toStep(frame, quiz + 1);
    await now(frame).locator('.opt').nth(0).click(); // Check is ready, with its ↵
    const marks = () =>
      frame.evaluate(() => {
        const open = document.querySelector('.step[data-state="now"]');
        const shown = (part) => [...open.querySelectorAll(`${part} .kbd`)].filter((k) => k.getClientRects().length > 0 && getComputedStyle(k).visibility === 'visible').length;
        return { list: shown('.ask-list'), main: shown('.acts') };
      });
    assert.deepEqual(await marks(), { list: 0, main: 1 }, 'closed: the main button has its mark');
    await askButton(frame).click();
    await list(frame).waitFor();
    // Enter sends the question the keyboard is on, which its focus ring says; the main button would check the answer.
    const ringed = () => frame.evaluate(() => [...document.querySelectorAll('.step[data-state="now"] .ask-list button')].map((b) => getComputedStyle(b).outlineStyle !== 'none' && parseFloat(getComputedStyle(b).outlineWidth) >= 3));
    await tab.keyboard.press('Shift+Tab');
    await tab.keyboard.press('Tab');
    assert.deepEqual([await marks(), await ringed()], [{ list: 0, main: 0 }, [true, false, false]], 'the first question, which Enter sends, has the ring; the main button no mark');
    await tab.keyboard.press('Tab');
    assert.deepEqual([await marks(), await ringed()], [{ list: 0, main: 0 }, [false, true, false]], 'the ring goes with the keyboard');
    await tab.keyboard.press('Shift+Tab');
    await tab.keyboard.press('Shift+Tab');
    assert.equal(await focused(frame), 'Ask');
    assert.deepEqual([await marks(), await ringed()], [{ list: 0, main: 0 }, [false, false, false]], 'on Ask, Enter closes the list: no mark');
    await tab.keyboard.press('Escape');
    assert.deepEqual(await marks(), { list: 0, main: 1 }, 'closed again: the main button has its mark back');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('one name in any host: the button reads Ask and is called “Ask about this step”, and Close while its list is open; the line under the list says where the answer comes', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    await teach(bridge);
    await opened(frame);
    for (const step of ['the opening card', 'a reading step']) {
      if (step !== 'the opening card') await press(frame);
      const button = askButton(frame);
      assert.equal((await button.textContent()).trim(), 'Ask', step);
      // Its tooltip too, for a panel so narrow that it is its icon alone.
      const names = () => button.evaluate((b) => [b.getAttribute('aria-label'), b.title]);
      assert.deepEqual(await names(), [NAME, NAME], `${step}: closed`);
      await ask(frame);
      assert.deepEqual([(await button.textContent()).trim(), ...(await names())], ['Close', 'Close the questions', 'Close the questions'], `${step}: open, it says what a press does`);
      assert.equal(await list(frame).getAttribute('aria-label'), 'Questions to ask');
      assert.equal(await list(frame).locator('.small-note').textContent(), FOOT);
      assert.doesNotMatch(await list(frame).evaluate((l) => `${l.getAttribute('aria-label')} ${l.textContent}`), /Claude|tutor/, 'nothing names one host');
      await button.click();
      assert.deepEqual([(await button.textContent()).trim(), await button.getAttribute('aria-label')], ['Ask', NAME], `${step}: closed again`);
    }
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('phone-11: a tap outside the open list only closes it: it picks no answer, skips nothing and goes to no other step', { timeout: 60000 }, async () => {
  const phone = await openHost(BOTH, PHONE, { width: 390, touch: true });
  try {
    const { tab, frame, bridge, seen } = phone;
    await inChat(tab, 'dark');
    const { blocks } = results.quicksort.result.structuredContent.lesson;
    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    await teach(bridge);
    await opened(frame);
    await press(frame);
    await frame.locator('#segs').tap();
    await frame.locator('#step-map button').nth(quiz + 1).tap();
    assert.equal(await at(frame), `step-${blocks[quiz].id}`);
    const openList = async () => {
      await askButton(frame).tap();
      await list(frame).waitFor();
    };

    await openList();
    await now(frame).locator('.opt').nth(1).tap();
    assert.ok(await list(frame).isHidden(), 'the tap closes the list');
    assert.equal(await picked(frame), -1, 'and picks no answer');
    assert.ok(await now(frame).locator('.sure').isHidden(), 'How sure does not come');
    // Skip, and the head's track of steps, do nothing either.
    await openList();
    await now(frame).locator('.acts .sec').getByRole('button', { name: 'Skip', exact: true }).tap();
    assert.ok(await list(frame).isHidden());
    assert.equal(await at(frame), `step-${blocks[quiz].id}`, 'the question is not skipped');
    await openList();
    await frame.locator('#segs').tap();
    assert.ok(await list(frame).isHidden());
    assert.ok(await frame.locator('#step-map').isHidden(), 'Contents stays closed');
    assert.equal(await at(frame), `step-${blocks[quiz].id}`, 'and the step is still the same');
    // Closed, the next tap does what it is for; and a tap on a question in the list sends it.
    await now(frame).locator('.opt').nth(1).tap();
    assert.equal(await picked(frame), 1, 'with the list closed, a tap picks the answer');
    await openList();
    const before = seen.messages.length;
    await list(frame).getByRole('button', { name: HINT, exact: true }).tap();
    await until(() => seen.messages.length, (n) => n === before + 1, 'the question tapped');
    assert.deepEqual(seen.errors, []);
  } finally {
    await phone.tab.close();
  }

  // With a mouse, the same.
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    const { blocks } = results.quicksort.result.structuredContent.lesson;
    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    await teach(bridge);
    await opened(frame);
    await press(frame);
    await toStep(frame, quiz + 1);
    await ask(frame);
    await now(frame).locator('.opt').nth(2).click();
    assert.ok(await list(frame).isHidden());
    assert.equal(await picked(frame), -1, 'a click outside picks no answer');
    assert.equal(await focused(frame), 'Ask', 'the keyboard goes back to Ask, as with Esc');
    await ask(frame);
    await toStep(frame, quiz + 2);
    assert.equal(await at(frame), `step-${blocks[quiz].id}`, 'a click on the strip goes nowhere while the list is open');
    assert.ok(await list(frame).isHidden());
    // A click the page makes itself, not the student's, goes on as usual.
    await ask(frame);
    await frame.evaluate(() => document.querySelector('.step[data-state="now"] .opt input').click());
    assert.equal(await picked(frame), 0);
    assert.deepEqual(seen.messages, []);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// What WebKit does with a press the page lets through (Safari, and so Claude's iPhone app; Firefox on a Mac does the
// same): a button, an option or a box takes no focus from the mouse or a finger, so the press moves the focus to the
// nearest element around it with a tabindex, or takes the focus away (EventHandler::dispatchMouseEvent). Chromium
// focuses the pressed control instead: this stops that and does what WebKit does. It listens on the frame's window,
// so it acts after the page's own listeners, as WebKit acts once the press has gone through them, and only if none
// of them prevented it.
const pressLikeWebKit = (frame) =>
  frame.evaluate(() =>
    addEventListener('mousedown', (e) => {
      const control = e.target.closest('button, select, input[type="radio"], input[type="checkbox"]');
      if (e.defaultPrevented || !control) return;
      e.preventDefault();
      let up = control.parentElement;
      while (up && !up.hasAttribute('tabindex')) up = up.parentElement;
      if (up) up.focus();
      else document.activeElement?.blur();
    }),
  );

test('WebKit presses (Safari, Claude’s iPhone app): a tap on a question sends it, a second press on Ask closes its list, a press on its note keeps it open, and a tap outside only closes it', { timeout: 90000 }, async () => {
  for (const phone of [false, true]) {
    const { tab, frame, bridge, seen } = phone ? await openHost(BOTH, PHONE, { width: 390, touch: true }) : await openHost(BOTH);
    const hit = (target) => (phone ? target.tap() : target.click());
    const on = phone ? 'a phone' : 'a Mac';
    try {
      const { topic, blocks } = results.quicksort.result.structuredContent.lesson;
      const [idea] = blocks;
      const quiz = blocks.findIndex((b) => b.type === 'quiz');
      await teach(bridge);
      await opened(frame);
      await press(frame);
      await pressLikeWebKit(frame);
      const openList = async () => {
        await hit(askButton(frame));
        await list(frame).waitFor();
        return questions(frame);
      };
      // What a press did: the messages it sent (waiting for one, if one comes, and then for the page to hear that it
      // went, as Ask opens again only then), whether the list is open, where the keyboard is, and the step.
      const after = async (before, waitForOne) => {
        if (waitForOne) await until(() => seen.messages.length, (n) => n > before, 'a message', 3000).catch(() => {});
        if (seen.messages.length > before) await until(() => frame.locator('#tutor-note').textContent(), (t) => t === CHECK, 'the note that it went');
        return { sent: seen.messages.slice(before), open: await list(frame).isVisible(), expanded: await askButton(frame).getAttribute('aria-expanded'), focus: await focused(frame), step: await at(frame) };
      };
      const did = {};
      const words = await openList();
      let before = seen.messages.length;
      await hit(list(frame).getByRole('button', { name: words[1], exact: true }));
      did.second = await after(before, true);
      await openList();
      before = seen.messages.length;
      await hit(list(frame).getByRole('button', { name: words[0], exact: true }));
      did.first = await after(before, true);
      await openList();
      before = seen.messages.length;
      await hit(askButton(frame));
      did.ask = await after(before, false);
      if (!(await list(frame).isVisible())) await openList();
      before = seen.messages.length;
      await hit(list(frame).locator('.small-note'));
      did.note = await after(before, false);
      const step = `step-${idea.id}`;
      assert.deepEqual(
        did,
        {
          second: { sent: [`${from(1, blocks.length, idea, topic)} ${words[1]}`], open: false, expanded: 'false', focus: 'Ask', step },
          first: { sent: [`${from(1, blocks.length, idea, topic)} ${words[0]} with a new comparison, not one from the lesson.`], open: false, expanded: 'false', focus: 'Ask', step },
          ask: { sent: [], open: false, expanded: 'false', focus: 'Ask', step },
          note: { sent: [], open: true, expanded: 'true', focus: 'question 1', step },
        },
        `on ${on}: a press on a question sends it, a second press on Ask closes the list, a press on its note keeps it open`,
      );

      // On a question, a tap outside the list only closes it, as in Chromium; then the next tap picks the answer. (Ask
      // first closes the list the note kept open, so the strip can go to the question.)
      await hit(askButton(frame));
      assert.ok(await list(frame).isHidden());
      if (phone) {
        await frame.locator('#segs').tap();
        await frame.locator('#step-map button').nth(quiz + 1).tap();
      } else await toStep(frame, quiz + 1);
      assert.equal(await at(frame), `step-${blocks[quiz].id}`);
      await openList();
      await hit(now(frame).locator('.opt').nth(1));
      assert.ok(await list(frame).isHidden(), `on ${on}: the tap closes the list`);
      assert.equal(await picked(frame), -1, 'and picks no answer');
      await hit(now(frame).locator('.opt').nth(1));
      assert.equal(await picked(frame), 1, 'with the list closed, a tap picks the answer');
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('content-1, chat-4: right but not sure, while the card asks why, Ask offers a hint toward the reason; once it is written or skipped, why it is right', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH, { ...INLINE, ...claude('dark') });
  try {
    await inChat(tab, 'dark');
    const { topic, blocks } = results.quicksort.result.structuredContent.lesson;
    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    const check = blocks[quiz];
    const q = check.questions[0];
    await teach(bridge);
    await opened(frame);
    await press(frame);
    await toStep(frame, quiz + 1);
    await now(frame).locator('.opt').nth(q.answer).click();
    await checkAs(frame, 'Not sure');
    assert.match(await now(frame).locator('.band').textContent(), /Correct, but you weren’t sure.*Explain why it is right/);

    const shown = await ask(frame);
    assert.deepEqual(shown, [WHY_HINT, NEEDED], 'a hint toward the reason, not the reason');
    assert.ok(!shown.includes('Why is that the right answer?'));
    await picture(tab, frame, seen, 'fix-ask');
    assert.equal(
      await tap(frame, seen, WHY_HINT),
      `${from(quiz + 1, blocks.length, check, topic)} The question: “${q.q}” I guessed “${q.options[q.answer]}” and it was right. The lesson asks me to say why in my own words first. ${WHY_HINT}`,
    );
    // Skip shows the lesson's reason: then why, in full, and the lesson's own questions.
    await now(frame).locator('.acts .sec').getByRole('button', { name: 'Skip', exact: true }).click();
    assert.match(await now(frame).locator('.band').textContent(), /Why:/);
    assert.deepEqual(await ask(frame), ['Why is that the right answer?', ...check.ask, 'Can you ask me a harder one like this?']);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('content-2: before a predict step’s guess, Ask about a line asks not to be told what the code prints, and another language’s notes wait for the guess', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH, { ...INLINE, ...claude('dark') });
  try {
    await inChat(tab, 'dark');
    await tab.route('https://cdn.jsdelivr.net/**', (route) => route.abort());
    const result = await taught('python-basics');
    const { topic, blocks } = result.structuredContent.lesson;
    const predict = blocks.find((b) => b.id === 'predict-list');
    const k = blocks.indexOf(predict);
    const js = predict.also.find((a) => a.language === 'JavaScript');
    await bridge.sendToolResult(result);
    await opened(frame);
    await press(frame);
    await toStep(frame, k + 1);
    const card = now(frame).locator('.line-card');
    const line = (n) => now(frame).locator('.lang-panel:not([hidden]) .code-gutter .ln').nth(n - 1);
    const guessing = 'I haven’t made my guess yet, so please don’t tell me what it prints. A hint first, please.';

    // Python's line 3: its note waits for the guess, and Ask about this line says the guess is still to make.
    await line(3).click();
    assert.match(await card.textContent(), /Its note opens after your guess\./);
    const python = predict.code.split('\n')[2];
    assert.equal(await sent(frame, seen, card.getByRole('button', { name: 'Ask about this line' })), `${from(k + 1, blocks.length, predict, topic)} Can you explain line 3 of the Python code, \`${python}\`? ${guessing}`);

    // The JavaScript tab: its notes on how it differs wait for the guess too.
    await now(frame).getByRole('tab', { name: 'JavaScript' }).click();
    await line(3).click();
    const text = await card.textContent();
    assert.match(text, /Its note opens after your guess\./);
    assert.doesNotMatch(text, /Not like Python/);
    assert.ok(!text.includes('undefined'), text);
    await picture(tab, frame, seen, 'fix-ask-predict');
    assert.equal(await sent(frame, seen, card.getByRole('button', { name: 'Ask about this line' })), `${from(k + 1, blocks.length, predict, topic)} Can you explain line 3 of the JavaScript code, \`${js.code.split('\n')[2]}\`? ${guessing}`);
    // A line with no note of its own says nothing about one.
    await line(1).click();
    assert.doesNotMatch(await card.textContent(), /Its note opens/);
    assert.deepEqual(seen.errors.filter((e) => !/^Failed to load resource/.test(e)), []);
  } finally {
    await tab.close();
  }
});

// page-tests/python.js has the rest of content-3: the messages of every kind of code step, once its code is changed.
test('content-3: code changed while it was checked or run: Claude hears of the code that was run, and what Ask sends says it was right and changed since; written again under the worked solution, Ask offers first to say if it is right', { timeout: 120000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH, { ...INLINE, ...claude('dark') });
  try {
    await inChat(tab, 'dark');
    await servePython(tab);
    const { topic, blocks } = (await load('python-basics')).lesson;
    const [squares, total] = ['squares', 'total'].map((id) => blocks.find((b) => b.id === id));
    await bridge.sendToolResult(await taught('python-basics'));
    await opened(frame);
    await press(frame);
    await toStep(frame, blocks.indexOf(squares) + 1);
    // Presses a button, and changes the code in the same moment: the run is of the code before the change.
    const pressThenChange = (button, to) =>
      button.evaluate((b, text) => {
        b.click();
        const box = b.closest('.step').querySelector('.code-edit');
        box.value = text;
        box.dispatchEvent(new Event('input', { bubbles: true }));
      }, to);
    // What the page last told Claude of this step, once it has the part named.
    const told = (part) => until(() => JSON.parse(seen.context.at(-1).replace(/^[^{]*/, '')).now, (now) => now?.[part] !== undefined, `“${part}” in the context`);
    const code = now(frame).locator('.code-edit');
    const right = 'for n in range(1, 6):\n    print(n * n)';
    await code.fill(right);
    await pressThenChange(now(frame).locator('[data-primary]'), 'print("not checked")');
    await now(frame).locator('.band').waitFor({ timeout: 90000 });
    assert.match(await now(frame).locator('.band').textContent(), /^Correct/);
    const check = await told('attempt');
    assert.deepEqual([check.attempt, check.printed, check.right], [right, '1\n4\n9\n16\n25\n', true], 'the code that was checked, with what it printed');
    // The student's message says the same: what was right is not what is in the box now.
    const start = `${from(blocks.indexOf(squares) + 1, blocks.length, squares, topic)} The code exercise: “${squares.prompt}” My code was right. Then I changed it. Here is my code now:\n\`\`\`python\n`;
    await ask(frame);
    assert.equal(await tap(frame, seen, 'What does this code do?'), `${start}print("not checked")\n\`\`\`\nI haven’t run it since I changed it. What does this code do?`);
    // Run, and changed again meanwhile.
    await code.fill('print(1)');
    await pressThenChange(now(frame).getByRole('button', { name: 'Run', exact: true }), 'print(2)');
    const run = await told('ran');
    assert.deepEqual([run.ran, run.printed], ['print(1)', '1\n'], 'the code that was run, with what it printed');
    await ask(frame);
    assert.equal(await tap(frame, seen, 'What does this code do?'), `${start}print(2)\n\`\`\`\nI haven’t run it since I changed it. What does this code do?`);

    // Two misses, the worked solution, then the student's own go at it, which the page does not mark any more.
    await toStep(frame, blocks.indexOf(total) + 1);
    const button = (name) => now(frame).getByRole('button', { name, exact: true });
    for (const [miss, help] of [['print(1)', 'Need a hint?'], ['print(2)', 'Show solution']]) {
      await code.fill(miss);
      await press(frame);
      await button(help).waitFor();
    }
    await button('Show solution').click();
    const mine = 'total = 0\nfor p in [3, 8, 5]:\n    total = p\nprint(total)';
    await code.fill(mine);
    await button('Run').click();
    await until(() => now(frame).locator('.code-out').textContent(), (t) => t === '5\n', 'what the student’s own code prints');
    assert.deepEqual(await ask(frame), ['Is my code right?', total.ask[0], 'Why does it print that?', 'Can you explain it line by line?']);
    await picture(tab, frame, seen, 'fix-ask-changed');
    assert.equal(
      await tap(frame, seen, 'Is my code right?'),
      `${from(blocks.indexOf(total) + 1, blocks.length, total, topic)} The code exercise: “${total.prompt}” I’ve seen the worked solution. Then I changed my code. Here is my code now:\n\`\`\`python\n${mine}\n\`\`\`\nIt printed:\n\`\`\`\n5\n\`\`\`\nIs my code right?`,
    );
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('content-4: the recap’s messages carry Try it’s count; Practise more asks to aim at what is still to work on only when something is', { timeout: 90000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    // Without its question, so nothing but Try it is left to do.
    const lesson = structuredClone(results['balisong-y2k'].result.structuredContent.lesson);
    lesson.blocks = lesson.blocks.filter((b) => b.type !== 'quiz');
    const { topic, blocks } = lesson;
    const how = blocks.find((b) => b.type === 'steps');
    await bridge.sendToolResult(withLesson(lesson, 'balisong-y2k'));
    await opened(frame);
    await press(frame);
    await toStep(frame, blocks.indexOf(how) + 1);
    for (let i = 1; i < how.items.length; i++) await press(frame);
    await press(frame); // Try it
    await now(frame).locator('.try-it input').fill('9');
    await press(frame);
    assert.match(await now(frame).locator('.band').textContent(), /^9 of 10 worked/);
    await toRecap(frame);
    assert.equal(await at(frame), 'step-recap');
    const tried = `Try it: 9 of ${how.tries.count} worked, target ${how.tries.target}`;
    await ask(frame);
    assert.equal(await tap(frame, seen, 'Can you quiz me on this lesson?'), `I’m at the recap of the lesson “${topic}”. My results: ${tried}. Can you quiz me on this lesson?`);
    assert.equal(await now(frame).locator('[data-primary] .go-label').textContent(), 'Practise more');
    assert.equal(await sent(frame, seen, now(frame).locator('[data-primary]')), `Please give me more practice on ${topic} (use the practice tool). My results: ${tried}.`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('content-4: with the run’s practice right and a question missed, the recap says both, and once all is done Practise more names what to work on; the opening card says the student is back at the start', { timeout: 90000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    const { topic, blocks } = results.quicksort.result.structuredContent.lesson;
    const run = blocks.findIndex((b) => b.type === 'algorithm');
    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    const check = blocks[quiz];
    const q = check.questions[0];
    const wrong = q.answer === 0 ? 1 : 0;
    await teach(bridge);
    await opened(frame);
    await press(frame);
    // The run's practice, right first time.
    await toStep(frame, run + 1);
    await now(frame).getByRole('button', { name: 'Try one yourself' }).click();
    const problem = (await now(frame).locator('.algo-practice .q').textContent()).match(/\[([\d, ]+)\]/)[1].split(', ').map(Number);
    await now(frame).locator('.algo-practice').getByLabel('Your answer').fill(trace('quick', problem).rounds[0].join(' '));
    await press(frame);
    assert.match(await now(frame).locator('.band').textContent(), /^Correct/);
    // The question, missed twice: the answer is shown.
    await toStep(frame, quiz + 1);
    await now(frame).locator('.opt').nth(wrong).click();
    await checkAs(frame, 'Think so');
    await press(frame);
    await now(frame).locator('.opt').nth(wrong).click();
    await press(frame);
    assert.deepEqual(await now(frame).locator('.band .band-h').allTextContents(), ['Not quite', 'The answer']);

    await toRecap(frame);
    assert.equal(await at(frame), 'step-recap');
    const said = 'questions: 0 of 1 right first time; algorithm practice: 1 of 1 right first time';
    await ask(frame);
    assert.equal(
      await tap(frame, seen, 'Can you go over what I got wrong?'),
      `I’m at the recap of the lesson “${topic}”. My results: ${said}. Still to put right: step ${quiz + 1}, “${check.title}”. Can you go over what I got wrong?`,
    );
    // The recap's one button, each time what is most worth doing: the review (skipped here), then the first step not
    // opened, on through the practice (both right), and only then more practice, aimed at the question still missed.
    const next = async (words) => {
      assert.equal(await label(frame), words);
      await press(frame);
    };
    await next('Review the 1');
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    await next('Go to step 4');
    await next('Continue');
    for (const answer of ['15', 'none']) {
      await now(frame).locator('.answer').fill(answer);
      await press(frame);
      assert.match(await now(frame).locator('.band').textContent(), /^Correct/);
      await press(frame);
    }
    assert.equal(await at(frame), 'step-recap');
    assert.equal(await label(frame), 'Practise more');
    assert.equal(
      await sent(frame, seen, now(frame).locator('[data-primary]')),
      `Please give me more practice on ${topic} (use the practice tool), aimed at what I still need to work on: step ${quiz + 1}, “${check.title}”, where I answered “${q.options[wrong]}”. My results: questions: 0 of 1 right first time; practice problems: 2 of 2 right first time; algorithm practice: 1 of 1 right first time.`,
    );
    // Back on the opening card.
    await toStep(frame, 0);
    await ask(frame);
    assert.ok((await tap(frame, seen, 'Can you explain this goal?')).startsWith(`I’m back at the start of the lesson “${topic}”.`));
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('content-4: for a code exercise, Practise more says what the student predicted, or what their own code did when it was checked', { timeout: 180000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    await servePython(tab);
    // The lesson's four exercises alone, so nothing else is left to do once they are answered.
    const result = await taught('python-basics');
    const { lesson } = result.structuredContent;
    lesson.blocks = ['predict-list', 'predict-copy', 'squares', 'total'].map((id) => lesson.blocks.find((b) => b.id === id));
    const { topic, blocks } = lesson;
    blocks.find((b) => b.id === 'squares').title = 'Make “range” reach 5';
    await bridge.sendToolResult(result);
    await opened(frame);
    // Misses each exercise on its first check and skips the review, then presses Practise more in the recap: the message
    // names each, with what the student did there. Curly quotes in a title or a guess are straight in the message, inside
    // its own.
    const missed = async (list) => {
      await press(frame); // Start
      const named = [];
      for (const [id, text, did] of list) {
        const k = blocks.findIndex((b) => b.id === id);
        await toStep(frame, k + 1);
        await now(frame).locator(blocks[k].task === 'predict' ? '.code-guess' : '.code-edit').fill(text);
        await press(frame);
        await now(frame).locator('.band').waitFor({ timeout: 90000 });
        assert.match(await now(frame).locator('.band').textContent(), /^Not quite/, id);
        named.push(`step ${k + 1}, “${blocks[k].title.replace(/[“”]/g, '"')}”, where ${did}`);
      }
      await toRecap(frame); // the next step, after the review
      for (const [id] of list) {
        assert.equal(await at(frame), `step-${id}-0-review`);
        await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
      }
      assert.equal(await at(frame), 'step-recap');
      assert.equal(await label(frame), 'Practise more');
      assert.equal(
        await sent(frame, seen, now(frame).locator('[data-primary]')),
        `Please give me more practice on ${topic} (use the practice tool), aimed at what I still need to work on: ${named.join('; ')}. My results: code exercises: 0 of ${list.length} right first time.`,
      );
    };
    // Wrong predictions, code that prints nothing, and code that stops on a misspelt name.
    await missed([
      ['predict-list', '3\nlime', 'I predicted “3 lime”'],
      ['predict-copy', '[70, 85]', 'I predicted “[70, 85]”'],
      ['squares', 'for n in range(1, 6):\n    n * n', 'my code printed nothing'],
      ['total', 'print(totl)', 'my code stopped with an error'],
    ]);
    // Started over: a guess typed on a phone, whose keyboard curls the quotes; code that prints the wrong thing; and a
    // loop that never ends, which the page stops.
    await frame.locator('#settings-btn').click();
    await frame.locator('#restart').getByRole('button', { name: 'Start over' }).click();
    await frame.locator('#restart').getByRole('button', { name: 'Clear and start again' }).click();
    await until(() => at(frame), (id) => id === 'step-goal', 'the opening card');
    await missed([
      ['predict-list', 'lime', 'I predicted “lime”'],
      ['predict-copy', '“[70, 85]”', 'I predicted “"[70, 85]"”'],
      ['squares', 'for n in range(1, 4):\n    print(n * n)', 'my code printed “1 4 9”'],
      ['total', 'while True:\n    pass', 'my code ran too long and was stopped'],
    ]);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('content-4: with nothing done, the recap says the student is at it, and offers the step they left off at; with every step opened and every check answered or skipped, it says they have finished, and Practise more names what was skipped; with nothing to get right, it asks for practice only', { timeout: 90000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    const { topic, blocks } = results.quicksort.result.structuredContent.lesson;
    await teach(bridge);
    await opened(frame);
    await press(frame);
    await toRecap(frame);
    await ask(frame);
    assert.equal(await tap(frame, seen, 'Can you quiz me on this lesson?'), `I’m at the recap of the lesson “${topic}”. Can you quiz me on this lesson?`);
    assert.equal(await label(frame), 'Go to step 2', 'step 1 was opened; the run was not');

    // Every step opened, and every check skipped: done, with each one still to put right.
    await press(frame);
    assert.equal(await at(frame), `step-${blocks[1].id}`);
    await now(frame).getByRole('button', { name: 'Try one yourself' }).click();
    await now(frame).locator('.acts .sec').getByRole('button', { name: 'Skip', exact: true }).click();
    assert.equal(await at(frame), `step-${blocks[2].id}`);
    await now(frame).locator('.acts .sec').getByRole('button', { name: 'Skip', exact: true }).click();
    assert.equal(await at(frame), `step-${blocks[3].id}`);
    await press(frame);
    for (const _ of blocks[4].problems) await now(frame).locator('.acts .sec').getByRole('button', { name: 'Skip', exact: true }).click();
    await toRecap(frame);
    assert.equal(await at(frame), 'step-recap');
    await ask(frame);
    assert.match(await tap(frame, seen, 'Can you quiz me on this lesson?'), new RegExp(`^I’ve finished the lesson “${topic.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}”\\. Still to put right: step 2, `));
    // The review skipped too: more practice, aimed at the four.
    assert.equal(await label(frame), 'Review the 4');
    await press(frame);
    for (let k = 0; k < 4; k++) await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    const skipped = (k, which = '') => `step ${k + 1}, “${blocks[k].title}”${which}, which I skipped`;
    assert.equal(
      await sent(frame, seen, now(frame).locator('[data-primary]')),
      `Please give me more practice on ${topic} (use the practice tool), aimed at what I still need to work on: ${[skipped(1), skipped(2), skipped(4, ', problem 1'), skipped(4, ', problem 2')].join('; ')}.`,
    );

    // A lesson to read, with nothing to get right: practice, aimed at nothing.
    const read = { ...quick(), topic: 'Quicksort, to read', blocks: blocks.filter((b) => ['note', 'compare'].includes(b.type)) };
    assert.equal(read.blocks.length, 2);
    await bridge.sendToolResult(withLesson(read));
    await until(() => frame.locator('#title').textContent(), (t) => t === read.topic, 'the lesson to read');
    await press(frame);
    await toRecap(frame);
    assert.equal(await label(frame), 'Practise more');
    assert.equal(await sent(frame, seen, now(frame).locator('[data-primary]')), `Please give me more practice on ${read.topic} (use the practice tool).`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('content-4: in the whole lesson on one page, the opening card says the student is back at its start once they have answered something', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    // A lesson written to show whole: every card is open from the start, the opening card first.
    const lesson = { ...quick(), pace: 'page' };
    const { topic, blocks } = lesson;
    const quiz = blocks.find((b) => b.type === 'quiz');
    await bridge.sendToolResult(withLesson(lesson));
    await opened(frame);
    assert.equal(await frame.locator('.step[data-state="now"]').count(), blocks.length + 2, 'every card is open');
    // Ask is for the card they are on: the opening card, once they pick it.
    const goalAsk = async () => {
      const before = seen.messages.length;
      await toStep(frame, 0);
      await frame.locator('#ask-btn').click();
      await frame.locator('#step-goal .ask-list').getByRole('button', { name: 'Can you explain this goal?', exact: true }).click();
      await until(() => seen.messages.length, (n) => n === before + 1, 'the question about the goal');
      return seen.messages.at(-1);
    };
    assert.ok((await goalAsk()).startsWith(`I’m starting the lesson “${topic}”.`), 'nothing done yet');
    const card = frame.locator(`#step-${quiz.id}`);
    await card.locator('.opt').nth(0).click();
    await checkAs(frame, 'Think so', card);
    assert.match(await card.locator('.band').textContent(), /^(Correct|Not quite)/);
    const m = await goalAsk();
    assert.ok(m.startsWith(`I’m back at the start of the lesson “${topic}”.`), m);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('content-5: with the run’s round question open, Ask treats it as a check: the question named, a hint first, the lesson’s own held back until it is answered', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    const { topic, blocks } = results.quicksort.result.structuredContent.lesson;
    const k = blocks.findIndex((b) => b.type === 'algorithm');
    const run = blocks[k];
    const own = run.ask[0].replace(/`/g, '');
    await teach(bridge);
    await opened(frame);
    await press(frame);
    await toStep(frame, k + 1);
    await now(frame).locator('details.algo-more summary').click();
    await now(frame).getByLabel('Predict where each pivot lands').check();
    const round = now(frame).locator('.algo-ask');
    for (let n = 0; n < 40 && !(await round.isVisible()); n++) await now(frame).getByRole('button', { name: 'Next move' }).click();
    assert.ok(await round.isVisible(), 'a round question is open');
    const asked = await round.locator('p').first().textContent();
    const note = await now(frame).locator('.algo-note').textContent();
    const [, move, of] = (await now(frame).locator('.algo-controls .count').textContent()).match(/^Move (\d+) of (\d+)/);

    assert.deepEqual(await ask(frame), [HINT, SAY, NEEDED], 'a hint first, and the lesson’s own wait');
    assert.equal(
      await tap(frame, seen, HINT),
      `${from(k + 1, blocks.length, run, topic)} In the quicksort run on ${run.input.join(', ')}, move ${move} of ${of}: “${note}” The run asks: “${asked}” I haven’t answered it yet. ${HINT}`,
    );
    // Answered: the move again, with the lesson's own question.
    await round.locator('button').first().click();
    assert.deepEqual(await ask(frame), ['Why does it make this move?', own, 'Explain it like I’m 5', 'What should I watch for here?']);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('chat-8: on the run, the questions about its practice name the practice problem, since Ask is far above it', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    const { topic, blocks } = results.quicksort.result.structuredContent.lesson;
    const k = blocks.findIndex((b) => b.type === 'algorithm');
    await teach(bridge);
    await opened(frame);
    await press(frame);
    await toStep(frame, k + 1);
    await now(frame).getByRole('button', { name: 'Try one yourself' }).click();
    const named = ['Can you give me a hint for the practice problem?', 'Can you say the practice problem another way?', 'Which idea do I need for the practice problem?'];
    assert.deepEqual(await ask(frame), named);
    const problem = await now(frame).locator('.algo-practice .q').textContent();
    assert.equal(await tap(frame, seen, named[0]), `${from(k + 1, blocks.length, blocks[k], topic)} The practice problem: “${problem}” I haven’t answered it yet. ${named[0]}`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('content-7: on a flashcard face down, the lesson’s own questions wait until it is turned', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    await tab.route('https://cdn.jsdelivr.net/**', (route) => route.abort());
    const result = await taught('python-basics');
    const lesson = result.structuredContent.lesson;
    const cards = lesson.blocks.find((b) => b.type === 'flashcards');
    cards.ask = ['Why does 9 / 3 give 3.0 and not 3?'];
    await bridge.sendToolResult(result);
    await opened(frame);
    await press(frame);
    await toStep(frame, lesson.blocks.indexOf(cards) + 1);
    assert.deepEqual(await ask(frame), [HINT, 'How can I remember these?'], 'face down: the card’s back stays out of the list');
    await askButton(frame).click();
    await press(frame); // Show the back
    assert.deepEqual(await ask(frame), ['Can you explain this answer?', cards.ask[0], 'How can I remember this one?', 'Can you quiz me another way?']);
    assert.deepEqual(seen.errors.filter((e) => !/^Failed to load resource/.test(e)), []);
  } finally {
    await tab.close();
  }
});

test('content-8: on the step that says a part could not be shown, Ask offers to teach that part, second in the list', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    const lesson = quick();
    const vs = lesson.blocks.find((b) => b.type === 'compare');
    const practice = lesson.blocks.find((b) => b.type === 'practice');
    vs.columns = 'one column'; // a block the page cannot read: it is left out, with a note on the step after it
    await bridge.sendToolResult(withLesson(lesson));
    await opened(frame);
    await press(frame);
    await toStep(frame, 4);
    assert.equal(await at(frame), `step-${practice.id}`);
    assert.match(await now(frame).locator('.left-out').textContent(), new RegExp(`“${vs.title}” couldn’t be shown on this page`));
    const teachIt = `Can you teach me “${vs.title}”?`;
    assert.deepEqual(await ask(frame), [HINT, teachIt, SAY, NEEDED], 'the step’s own first question stays first');
    assert.equal(await tap(frame, seen, teachIt), `I’m on step 4 of 4, “${practice.title}”, in the lesson “${lesson.topic}”. ${teachIt} It couldn’t be shown on my screen.`);
    assert.ok(seen.errors.every((e) => /blocks\[3\]/.test(e)), seen.errors.join('\n'));
  } finally {
    await tab.close();
  }
});

test('content-9: Ask Claude to check it names the question, for order and label questions too', { timeout: 90000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    const { topic, blocks } = results['balisong-y2k'].result.structuredContent.lesson;
    const k = blocks.findIndex((b) => b.type === 'quiz');
    const quiz = blocks[k];
    const [first, order, label] = quiz.questions;
    const parts = blocks.find((b) => b.id === label.diagram);
    await teach(bridge, 'balisong-y2k');
    await opened(frame);
    await press(frame);
    await toStep(frame, k + 1);
    await now(frame).locator('.opt').nth(first.answer).click();
    await checkAs(frame, 'Think so');
    await press(frame); // Next question
    // Right but not sure, a reason written, then the tutor asked to check it.
    const reasonChecked = async (reason) => {
      await checkAs(frame, 'Not sure');
      await now(frame).locator('.band textarea.explain').fill(reason);
      await press(frame); // Explain
      return sent(frame, seen, now(frame).locator('.acts .sec').getByRole('button', { name: 'Ask Claude to check it' }));
    };

    // The order question, put right with ↑.
    for (const [p, item] of order.items.entries()) {
      for (let n = 0; n < order.items.length; n++) {
        const shown = await now(frame).locator('.order-list .item').allTextContents();
        const c = shown.findIndex((t) => t.replace(/^\d+\.\s*/, '') === item);
        if (c === p) break;
        await now(frame).locator('.order-list li').nth(c).getByRole('button', { name: `Move "${item}" up` }).click();
      }
    }
    const why = 'You can only roll it once it has swung out.';
    assert.equal(await reasonChecked(why), `${from(k + 1, blocks.length, quiz, topic)} Is my reason right? The question: “${order.q}” The answer: “${order.items.join(' → ')}”. My reason: ${why}`);
    await press(frame); // Next question

    // The label question, each part named.
    const names = label.targets.map((t) => parts.labels.find((l) => l.on === t).text);
    for (const [i, text] of names.entries()) await now(frame).locator('.label-picks select').nth(i).selectOption(text);
    const because = 'The bite handle is on the edge side.';
    assert.equal(await reasonChecked(because), `${from(k + 1, blocks.length, quiz, topic)} Is my reason right? The question: “${label.q}” The answer: “${names.map((t, i) => `${i + 1} = ${t}`).join(', ')}”. My reason: ${because}`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// The rows of the list of steps: each one's name and the line under it, from step 1 on.
const planRows = (frame) => frame.locator('#map-list .map-row').evaluateAll((rows) => rows.filter((r) => /^\d/.test(r.querySelector('.n').textContent)).map((r) => [r.querySelector('.t').textContent, r.querySelector('.s')?.textContent ?? '']));
const wordsOf = (t) => new Set(String(t).toLowerCase().replace(/’/g, "'").match(/[\p{L}\p{N}]+/gu) ?? []);

test('content-15: a line the page makes up for a step without a summary says something its name does not', { timeout: 60000 }, async () => {
  // The balisong lesson as 0.5.0 lessons were written: no summaries.
  const bali = structuredClone(results['balisong-y2k'].result.structuredContent.lesson);
  for (const b of bali.blocks) delete b.summary;
  // The Python lesson with no titles either.
  const pyResult = await taught('python-basics');
  const py = pyResult.structuredContent.lesson;
  for (const b of py.blocks) {
    delete b.summary;
    delete b.title;
  }
  for (const [name, lesson, result] of [['balisong-y2k', bali, withLesson(bali, 'balisong-y2k')], ['python-basics', py, pyResult]]) {
    const { tab, frame, bridge, seen } = await openHost(BOTH);
    try {
      await tab.route('https://cdn.jsdelivr.net/**', (route) => route.abort());
      await bridge.sendToolResult(result);
      await opened(frame);
      const rows = await planRows(frame);
      assert.equal(rows.length, lesson.blocks.length);
      for (const [title, line] of rows) {
        if (!line) continue;
        const said = wordsOf(line);
        const named = [...wordsOf(title)].filter((w) => w.length > 2 && !['the', 'and', 'you'].includes(w));
        assert.ok(!named.every((w) => said.has(w)), `${name}: “${line}” says again what “${title}” says`);
      }
      if (name === 'balisong-y2k') assert.deepEqual(rows.find(([t]) => t === "Your try beside a pro's"), ["Your try beside a pro's", 'Film a try and compare it']);
      else {
        const lineOf = (title) => rows.find(([t]) => t === title)?.[1];
        assert.equal(lineOf('Diagram'), '', 'a drawing named Diagram needs no line saying it is a drawing');
        assert.equal(lineOf('Side by side'), '');
        assert.equal(lineOf('In order'), '3 stages that repeat', 'a line that adds to the name stays');
      }
      assert.deepEqual(seen.errors.filter((e) => !/^Failed to load resource/.test(e)), []);
    } finally {
      await tab.close();
    }
  }
});

test('content-17: a summary or a question in a right-to-left script reads from the right, its full stop at its end', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH, { ...INLINE, ...claude('dark') });
  try {
    await inChat(tab, 'dark');
    const lesson = quick();
    const summary = 'عُدّ المقارنات بنفسك على قائمة مرتبة.';
    const question = 'لماذا ينتهي المحور في مكانه؟';
    lesson.blocks[0].summary = summary;
    lesson.blocks[0].ask = [question];
    await bridge.sendToolResult(withLesson(lesson));
    await opened(frame);
    // Where a box's text sits in it: its direction, and how far its text is from each side.
    const sides = (locator) =>
      locator.evaluate((e) => {
        const r = document.createRange();
        r.selectNodeContents(e);
        const text = r.getBoundingClientRect();
        const box = e.getBoundingClientRect();
        return { dir: getComputedStyle(e).direction, left: Math.round(text.left - box.left), right: Math.round(box.right - text.right) };
      });
    await press(frame);
    await frame.locator('[aria-controls="step-map"]:visible').click();
    const line = frame.locator('#map-list .map-row .s', { hasText: summary });
    assert.equal(await line.textContent(), summary);
    const s = await sides(line);
    assert.equal(s.dir, 'rtl', JSON.stringify(s));
    assert.ok(s.right <= 1 && s.left > 20, `the line sits at the right of its row: ${JSON.stringify(s)}`);
    // An English summary beside it reads from the left, as before.
    const english = await sides(frame.locator('#map-list .map-row .s', { hasText: lesson.blocks[1].summary }));
    assert.ok(english.dir === 'ltr' && english.left <= 1, JSON.stringify(english));
    await frame.locator('[aria-controls="step-map"]:visible').click();

    await ask(frame);
    const q = list(frame).getByRole('button', { name: question, exact: true });
    const w = await sides(q.locator('span').first());
    assert.equal(w.dir, 'rtl', JSON.stringify(w));
    const button = await q.evaluate((b) => [b.getBoundingClientRect(), b.querySelector('span').getBoundingClientRect()].map((r) => [Math.round(r.left), Math.round(r.right)]));
    assert.ok(button[0][1] - button[1][1] <= 14, `the question starts at the button’s right: ${JSON.stringify(button)}`);
    await picture(tab, frame, seen, 'fix-ask-rtl');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('content-14: at 1200px, the open outline shows each example step’s summary on one line', { timeout: 90000 }, async () => {
  for (const name of ['quicksort', 'balisong-y2k', 'python-basics']) {
    const host = await openHost(BOTH, { displayMode: 'fullscreen', availableDisplayModes: ['inline', 'fullscreen'], ...claude('dark') }, { width: 1200 });
    const { tab, frame, bridge, seen, setContext } = host;
    try {
      await tab.setViewportSize({ width: 1200, height: 1000 }); // room for the 14 rows of the longest
      setContext({});
      await inChat(tab, 'dark');
      await tab.route('https://cdn.jsdelivr.net/**', (route) => route.abort());
      const result = name === 'python-basics' ? await taught(name) : results[name].result;
      await bridge.sendToolResult(result);
      await opened(frame);
      await press(frame);
      const rows = await frame.evaluate(() =>
        [...document.querySelectorAll('#chips .chip .s')].map((s) => ({ text: s.textContent, lines: Math.round(s.getBoundingClientRect().height / parseFloat(getComputedStyle(s).lineHeight)) })),
      );
      const { blocks } = result.structuredContent.lesson;
      assert.deepEqual(rows.slice(1, -1).map((r) => r.text), blocks.map((b) => b.summary.replace(/`/g, '')), `${name}: the open outline shows every summary`);
      assert.deepEqual(rows.slice(1, -1).filter((r) => r.lines !== 1), [], `${name}: each on one line`);
      if (name === 'quicksort') await picture(tab, frame, seen, 'fix-ask-outline');
      assert.deepEqual(seen.errors.filter((e) => !/^Failed to load resource/.test(e)), []);
    } finally {
      await tab.close();
    }
  }
});

test('content-14: each example’s own questions take at most two lines of a button, inline at 760px and on a 390px phone', { timeout: 120000 }, async () => {
  const asks = [];
  for (const name of ['quicksort', 'balisong-y2k', 'python-basics']) for (const b of (await load(name)).lesson.blocks) asks.push(...(b.ask ?? []));
  assert.ok(asks.length > 10, `${asks.length} questions`);
  for (const [width, context, opts] of [[760, INLINE, {}], [390, PHONE, { touch: true }]]) {
    const { tab, frame, bridge, seen } = await openHost(BOTH, context, { width, ...opts });
    try {
      await bridge.sendToolResult(results.quicksort.result);
      await opened(frame);
      // Two at a time, as a reading step's own questions, which show at once.
      for (let i = 0; i < asks.length; i += 2) {
        const lesson = quick();
        lesson.blocks[0].ask = asks.slice(i, i + 2);
        await bridge.sendToolResult(withLesson(lesson));
        await until(() => frame.evaluate(() => document.querySelector('.step[data-state="now"]')?.id), (id) => id === 'step-goal', 'the lesson again');
        await press(frame);
        await ask(frame);
        const lines = await list(frame).locator('button').evaluateAll((all) =>
          all.map((b) => {
            const words = b.querySelector('span');
            return [words.textContent, Math.round(words.getBoundingClientRect().height / parseFloat(getComputedStyle(words).lineHeight))];
          }),
        );
        for (const q of asks.slice(i, i + 2)) {
          const [, n] = lines.find(([text]) => text === q.replace(/`/g, '')) ?? [q, NaN];
          assert.ok(n <= 2, `at ${width}px “${q}” takes ${n} lines`);
        }
      }
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('panel-5: a page of practice opens on how many problems it has, with one way in', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    const lesson = quick();
    const practice = lesson.blocks.find((b) => b.type === 'practice');
    const only = { topic: `Practice: ${lesson.topic}`, goal: `More practice on ${lesson.topic}, new problems each time.`, blocks: [{ type: 'practice', id: 'practice', title: 'Practice', problems: practice.problems, sources: practice.sources }] };
    await bridge.sendToolResult(withLesson(only));
    await opened(frame);
    assert.match(await now(frame).locator('.plan-h').textContent(), /^2 problems · about \d+ min$/);
    assert.equal(await now(frame).locator('.plan').count(), 0, 'no list of the one step');
    assert.equal(await now(frame).getByRole('button', { name: 'Test me first' }).count(), 0, 'the one step is the test: one way in');
    assert.equal((await now(frame).locator('[data-primary] .go-label').textContent()).trim(), 'Start');
    await press(frame);
    assert.equal(await at(frame), 'step-practice');
    // A lesson whose first check comes later keeps both ways in, and says how many steps.
    const { tab: t2, frame: f2, bridge: b2 } = await openHost(BOTH);
    try {
      await b2.sendToolResult(results.quicksort.result);
      await opened(f2);
      assert.match(await now(f2).locator('.plan-h').textContent(), /^5 steps · /);
      assert.deepEqual(await now(f2).locator('.plan > li').allTextContents(), results.quicksort.result.structuredContent.lesson.blocks.map((b, k) => `${k + 1}${b.title}`));
      assert.equal(await now(f2).getByRole('button', { name: 'Test me first' }).count(), 1);
    } finally {
      await t2.close();
    }
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('panel-5: “Test me first” is offered where it goes a way of its own: in a lesson that opens with a question it goes from check to check, and one that opens with a run opens on its practice; where every step is a question, the main button goes the same way', { timeout: 120000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    // A lesson of these blocks of the example, open on its goal.
    const show = async (ids) => {
      const lesson = quick();
      lesson.topic = ids.join(', ');
      lesson.blocks = ids.map((id) => lesson.blocks.find((b) => b.id === id));
      await bridge.sendToolResult(withLesson(lesson));
      await until(() => frame.locator('#title').textContent(), (t) => t === lesson.topic, 'the lesson');
      await steady(frame);
      assert.equal(await at(frame), 'step-goal');
    };
    const testMe = () => now(frame).getByRole('button', { name: 'Test me first' });
    const main = () => now(frame).getByRole('button', { name: 'Start' });
    const practising = () => now(frame).locator('.algo-practice').isVisible();
    // The steps a way in goes through, to the first that comes back in the review: Skip on each question of a step
    // that has one open, else the main button.
    const walk = async (way) => {
      await way().click();
      const path = [];
      for (let id = await at(frame); !/-review$|^step-recap$/.test(id); id = await at(frame)) {
        path.push(id.replace('step-', '') + ((await practising()) ? ' (its practice)' : ''));
        while ((await at(frame)) === id) {
          const skip = now(frame).getByRole('button', { name: 'Skip', exact: true });
          await ((await skip.count()) ? skip.click() : press(frame));
        }
      }
      return path;
    };

    // Opens with a question: test me skips the two steps that teach.
    const question = ['check', 'idea', 'vs', 'practice'];
    await show(question);
    assert.equal(await testMe().count(), 1, 'a way past the steps that teach');
    assert.deepEqual(await walk(testMe), ['check', 'practice']);
    await show(question);
    assert.deepEqual(await walk(main), question);

    // Opens with a run: test me opens it on its practice, and goes on from check to check.
    const run = ['run', 'idea', 'check', 'practice'];
    await show(run);
    assert.equal(await testMe().count(), 1);
    assert.deepEqual(await walk(testMe), ['run (its practice)', 'check', 'practice']);
    await show(run);
    assert.deepEqual(await walk(main), run);
    // The run alone: straight to its practice, or the run first.
    await show(['run']);
    assert.equal(await testMe().count(), 1);
    assert.deepEqual(await walk(testMe), ['run (its practice)']);

    // Only questions: both ways would go through them all, so there is one.
    await show(['check', 'practice']);
    assert.equal(await testMe().count(), 0, 'one way in');
    assert.deepEqual(await walk(main), ['check', 'practice']);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});
