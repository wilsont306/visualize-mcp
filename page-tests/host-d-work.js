// npm run test:host (this file: node --test page-tests/host-d-work.js)
//
// The work a step can hold, measured against docs/design/system.md (section 4, from the code area to the footage step):
// the run of an algorithm, code to read, run, change and write, tables, drawings, cycles, photos and flashcards, how to do
// something with its 3D model and Try it, the 3D model by itself, and the footage step. Each is looked at in the states a
// student brings it to, on a phone, in Claude's side panel, in the chat and in full screen, light and dark: its parts stand
// on the card's edges, its words and lines keep their sizes and stand out on every ground Claude may put behind them, and
// there is nothing too small to press. The first test does all of it from start to end, as a student would.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { ALGORITHMS, trace } from '../src/engines/algorithms.js';
import { useHost, results, openHost, until, now, primary, label, press, at, goTo, went, openLine, blockOf, setWidth, steady, fitted, claude, CHATS, paintChat, show, lowContrast, nextLine, loadClip, trackHands, servePython, mediaFor, opened, SHOTS, snap, saveSheet } from './harness.js';
import { give } from './leaf.js';

useHost(['quicksort', 'balisong-y2k', 'python-basics']);

// What the page may tell Claude, and what becomes of a message it posts: the chat takes it, turns it down, or has no way
// for a page to send one.
const CAPS = { updateModelContext: { text: {} }, message: { text: {} } };
const TAKES = { takes: CAPS, refuses: CAPS, none: { updateModelContext: { text: {} } } };
// The four widths the page is seen at: a phone and a chat, where the host makes the frame as tall as the page,
// and Claude's side panel as it opens and full screen, whose height is the host's.
const PLACES = { phone: { width: 390, touch: true }, panel: { width: 620, full: true }, chat: { width: 717 }, full: { width: 1280, full: true } };

// Opens a lesson in one of them, closed after use. width: another than the place's. full: in full screen, so tall.
// choose: what the student picks in the settings, by its words there. change: other values for some of the lesson's
// blocks, by their id. only: the ids of the blocks the lesson has, if not all. blocks: others than its own. python: the
// page gets Python from a local copy ('runs'), is refused it ('fails'), or is left loading it, until use calls refuse()
// if it does. photo: a step's photo, by the step's id, in this shape. cap: how tall the chat lets the view be. chat: what
// becomes of its messages (TAKES). start: the button of the first card that begins the lesson, if not the main one.
async function lessonIn(example, { theme = 'dark', place = 'chat', width = PLACES[place].width, full = PLACES[place].full ?? false, height = 900, choose = [], change = {}, blocks: other, python, photo, cap, only, chat = 'takes', start }, use) {
  const { touch = false } = PLACES[place];
  const context = { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'], ...claude(theme), ...(touch ? { platform: 'mobile', deviceCapabilities: { touch: true, hover: false } } : {}), ...(cap ? { containerDimensions: { maxHeight: cap } } : {}) };
  const host = await openHost(TAKES[chat], context, { width, touch });
  const { tab, frame, bridge, seen } = host;
  tab.setDefaultTimeout(20000);
  if (chat === 'refuses') bridge.onmessage = async () => ({ isError: true });
  let refused = python === 'fails';
  const waiting = []; // what the page asked for of Python, not answered yet
  const refuse = () => {
    refused = true;
    return Promise.all(waiting.splice(0).map((route) => route.abort()));
  };
  try {
    await paintChat(tab, theme);
    if (python === 'runs') await servePython(tab);
    else await tab.route(/cdn\.jsdelivr\.net/, (route) => (refused ? route.abort() : waiting.push(route)));
    const { args, result } = results[example];
    const blocks = other ?? result.structuredContent.lesson.blocks.filter((b) => !only || only.includes(b.id)).map((b) => ({ ...b, ...change[b.id] }));
    if (photo) {
      const [[id, shape]] = Object.entries(photo);
      const [w, h] = { landscape: [960, 533], portrait: [600, 800] }[shape];
      await tab.route(/upload\.wikimedia\.org/, (route) => route.fulfill({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#7A8FA3"/></svg>` }));
      await bridge.sendToolInput({ arguments: args });
      await bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, media: { [`${id}:0`]: mediaFor(shape).lesson } } });
      await opened(frame);
    } else await show(host, { example, lesson: { blocks } });
    if (full) {
      await tab.setViewportSize({ width, height });
      await frame.locator('#full-btn').click();
      await until(() => frame.evaluate(() => document.documentElement.dataset.display), (d) => d === 'fullscreen', 'full screen');
    }
    await (start ? button(now(frame), start) : primary(frame)).click();
    if (choose.length) {
      await frame.locator('#settings-btn').click();
      for (const words of choose) await frame.locator('#settings').getByRole('radio', { name: words, exact: true }).check();
      await frame.locator('#settings-btn').click();
    }
    await use({ ...host, card: now(frame), refuse, settled: () => (full ? steady(frame) : fitted(tab, frame, seen, cap)) });
    // A chat that refuses Python says so in the console.
    assert.deepEqual(seen.errors.filter((e) => !refused || !/jsdelivr|Failed to load resource|dynamically imported module/.test(e)), []);
  } finally {
    await tab.close();
  }
}
const button = (card, name) => card.getByRole('button', { name, exact: true });
// The lesson's run, as the engine has it: its moves, and the rounds it can ask about.
const run = () => trace(blockOf('quicksort', 'algorithm').algorithm, blockOf('quicksort', 'algorithm').input);
// The frame may use the camera, which shows a grey picture.
const camera = (frame) =>
  frame.evaluate(() => {
    for (const policy of ['permissionsPolicy', 'featurePolicy']) Object.defineProperty(document, policy, { configurable: true, value: { allowsFeature: (f) => f === 'camera' } });
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 160, height: 120 });
      const g = canvas.getContext('2d');
      const paint = () => {
        g.fillStyle = '#7A8AA0';
        g.fillRect(0, 0, 160, 120);
        requestAnimationFrame(paint);
      };
      paint();
      return canvas.captureStream(30);
    };
  });
// A file that is not a video, given to the footage step through one of its buttons, and what its slot says then.
const NOT_PLAYED = 'This clip can’t be played here. Try another file.';
const loadBroken = async ({ tab, card }, name = 'Load my clip') => {
  const [chooser] = await Promise.all([tab.waitForEvent('filechooser'), card.getByRole('button', { name }).click()]);
  await chooser.setFiles({ name: 'notes.webm', mimeType: 'video/webm', buffer: Buffer.from('not a video') });
  await until(() => card.locator('.clip-slot').nth(name === 'Load my clip' ? 0 : 1).innerText(), (words) => words === NOT_PLAYED, `why the file from ${name} is not there`);
};

// ---- From start to end ---------------------------------------------------------------------------------------------------
// The student's way through each lesson's work, by the main button where there is one: what it says at each press.
test('d-work driver: the run, code, tables, drawings, cards, the how-to, the 3D model and the footage step are each done from start to end, with the next thing to do on the main button', { timeout: 180000 }, async () => {
  const done = async (frame, id, how) => assert.match(await went(frame, `step-${id}`), how, id);
  await lessonIn('quicksort', {}, async ({ frame, card }) => {
    await goTo(frame, 'run');
    let pressed = 0;
    for (; (await label(frame)) === 'Next move'; pressed++) await press(frame);
    assert.equal(pressed, run().steps.length, 'every move is one press of the main button');
    assert.equal(await label(frame), 'Check', 'the practice comes after the last move');
    await button(card, 'Skip').click();
    assert.equal(await at(frame), 'step-check');
  });
  await lessonIn('python-basics', { python: 'runs' }, async ({ frame, card }) => {
    const says = (what) => until(() => label(frame), (t) => t === what, `the main button to say ${what}`, 40000);
    await goTo(frame, 'predict-list');
    await card.locator('.code-guess').fill('4 pear');
    await says('Run to check');
    await press(frame);
    await says('Continue');
    await press(frame);
    assert.equal(await at(frame), 'step-alias');
    await goTo(frame, 'loop');
    await card.locator('.stage-card').nth(1).click();
    await press(frame);
    assert.equal(await at(frame), 'step-squares');
    for (const [id, code] of [['squares', 'for n in range(1, 6):\n    print(n * n)'], ['total', 'prices = [3, 8, 5]\nprint(sum(prices))']]) {
      await goTo(frame, id);
      await card.locator('.code-edit').fill(code);
      await says('Check');
      await press(frame);
      await says('Continue');
      await press(frame);
      await done(frame, id, /output matched/);
    }
    assert.equal(await at(frame), 'step-cards');
    for (const {} of blockOf('python-basics', 'flashcards').cards) for (const words of ['Show the back', 'Knew it']) {
      assert.equal(await label(frame), words);
      await press(frame);
    }
    await says('Continue');
  });
  await lessonIn('balisong-y2k', {}, async (host) => {
    const { frame, card } = host;
    await goTo(frame, 'move');
    assert.equal(await label(frame), 'Play');
    await press(frame);
    await until(() => label(frame), (t) => t === 'Continue', 'the move to play to its end', 30000);
    await press(frame);
    assert.equal(await at(frame), 'step-how');
    const { items, tries } = blockOf('balisong-y2k', 'steps');
    for (let k = 1; k < items.length; k++) await press(frame);
    assert.equal(await label(frame), 'Try it');
    await press(frame);
    await card.locator('.try-it input').fill(String(tries.target));
    await press(frame);
    await press(frame);
    assert.equal(await at(frame), 'step-you-vs-pro');
    await done(frame, 'how', new RegExp(`${tries.target} of ${tries.count} worked`));
    await loadClip(host);
    assert.equal(await label(frame), 'Continue');
    await press(frame);
    assert.equal(await at(frame), 'step-check');
  });
});

// ---- Every state of the work, at every width --------------------------------------------------------------------------------
// The way through a lesson's work, which calls see(name) at each state there is something new to look at in: the lesson,
// how it is opened, and the walk.
const WALKS = [
  ['quicksort', {}, async ({ frame, card, see }) => {
    await goTo(frame, 'check');
    await see('a question');
    await goTo(frame, 'vs');
    await see('a table');
  }],
  ['quicksort', {}, async ({ frame, card, see }) => {
    await goTo(frame, 'run');
    await see('the run, to start with');
    for (let k = 0; k < 6; k++) await press(frame);
    await see('the run, six moves in');
    if (!(await card.locator('.algo-lines').evaluate((lines) => lines.open))) await card.locator('.algo-lines summary').click();
    for (const fold of await card.locator('.algo-folds summary').all()) await fold.click();
    await card.locator('.algo-more .tick').click();
    while (await card.locator('.algo-ask').isHidden()) await press(frame);
    await see('the run, its folds open, with a round to guess');
    await card.locator('.algo-ask button').last().click();
    await see('the run, a round guessed');
    await button(card, 'Reversed').click();
    await button(card, 'Try one yourself').click();
    await see('the practice of a run');
    // Two answers that no array of the practice's numbers is, so neither is right.
    const many = (await card.locator('.algo-practice .q').textContent()).match(/\d+(, \d+)+/)[0].split(', ').length;
    const answer = async (digit) => {
      await card.locator('.algo-practice .answer').fill(Array(many).fill(digit).join(', '));
      await press(frame);
    };
    await answer(0);
    await see('the practice of a run, missed');
    await press(frame);
    await answer(1);
    await see('the practice of a run, over');
  }],
  ['python-basics', { python: 'runs' }, async ({ frame, card, see }) => {
    const over = () => until(() => card.locator('.band:visible, .err-card:visible').count(), (n) => n > 0, 'what the check says', 40000);
    await goTo(frame, 'indexes');
    await see('a drawing');
    await goTo(frame, 'predict-list');
    await see('code to guess from');
    await openLine(card);
    await see('code, a line open');
    await card.getByRole('tab', { name: 'Java', exact: true }).click();
    await see('code in Java');
    await card.getByRole('tab', { name: 'Python', exact: true }).click();
    await card.locator('.code-guess').fill('3 pear');
    await press(frame);
    await over();
    await see('a guess, not quite');
    await goTo(frame, 'loop');
    await card.locator('.stage-card').nth(1).click();
    await see('a cycle');
    await goTo(frame, 'squares');
    await see('code to change');
    await card.locator('.code-edit').fill('for n in range(1, 6):\n    print(m * n)');
    await see('code being changed');
    await press(frame);
    await over();
    await see('code with an error');
    await goTo(frame, 'total');
    await see('code to write');
    await goTo(frame, 'cards');
    await see('a flashcard');
    await press(frame);
    await see('a flashcard, turned');
  }],
  ['python-basics', { python: 'fails' }, async ({ frame, card, see }) => {
    await goTo(frame, 'predict-list');
    await until(() => card.locator('.py-down').isVisible(), Boolean, 'the page to say that Python did not load');
    await see('code, without Python');
    await card.locator('.code-guess').fill('4 pear');
    await press(frame);
    await until(() => label(frame), (words) => words === 'Continue', 'the guess to be sent');
    await see('a guess, sent to Claude');
  }],
  ['balisong-y2k', { photo: { intro: 'portrait' } }, async ({ frame, card, see }) => {
    await goTo(frame, 'intro');
    await until(() => card.locator('.photo img').evaluate((img) => img.complete && img.naturalWidth > 0), Boolean, 'the photo');
    await see('a photo');
    await goTo(frame, 'parts');
    await see('a drawing with long labels');
    await goTo(frame, 'move');
    await see('the 3D model');
    while (await button(card, 'Next pose').isEnabled()) await button(card, 'Next pose').click();
    await see('the 3D model, watched');
    await goTo(frame, 'how');
    await see('how to do it');
    for (let k = 0; k < 2; k++) await press(frame);
    await see('how to do it, its third step');
    for (let k = 0; k < 2; k++) await press(frame);
    await see('Try it');
    await card.locator('.try-it input').fill('1');
    await press(frame);
    await see('Try it, short of the target');
  }],
  ['balisong-y2k', {}, async (host) => {
    const { tab, frame, card, see } = host;
    await goTo(frame, 'you-vs-pro');
    await see('footage');
    await loadBroken(host);
    await see('footage, a file that can’t be played');
    await trackHands(tab);
    await loadClip(host);
    await see('footage, a clip in');
    await card.locator('.pro-compare > summary').click();
    await loadClip(host, 'Load the pro clip');
    await button(card, 'Track and compare').click();
    await until(() => card.locator('.report').innerText(), (t) => t.includes('% match'), 'the comparison', 40000);
    assert.equal(await card.locator('.report .table-scroll').evaluate((box) => box.scrollWidth <= box.clientWidth), true, 'the figures fit: nothing to scroll to');
    await see('footage, compared');
  }],
];

// Where the parts of these steps stand, in px from the edge the card's words start on: on it, by their box or by their
// first letter, or 12px into the margin, as rows, rules and tables do. In a column beside another it is that column's
// edge. Each of them is seen on the way: the Line notes on a touch screen only.
const LINE_NOTES = '.line-notes > span';
const STANDS = {
  box: [0, '.bars, .algo-key, .algo-ask .actions, .drawing, .photo img, .card-face, .rig-scrub, .rig-stage, .rig-acts, .clip-stage, .code-acts, .code-guess, .lc-acts .btn, .loop-note, .py-down .btn'],
  words: [0, `.card-title > *, .algo-note, .algo-controls .count, .algo-ask p, .algo-code h3, .algo-folds > :first-child summary, figcaption, ${LINE_NOTES}, .lc-h, .field-label, .code-out, .err-card p, .py-down p, .stages .n, .compare tbody th, .try-it p, .went-wrong .n, .checkpoints li, .refs b, .try-note, .pro-compare summary`],
  margin: [-12, '.pseudo, .table-scroll, .line-card, .code-out, .err-card, .stages .btn-row, .step-list .btn-row, .try-it, .went-wrong .btn-row, .refs .btn-row'],
};

// In the page: what is off in the open card, a line each, and which parts of STANDS show.
function measure({ width, touch, stands }) {
  const card = document.querySelector('.step[data-state="now"] .cell');
  const shows = (e) => e.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true }) && [...e.getClientRects()].some((r) => r.width > 1 && r.height > 1);
  const all = (parts) => [...card.querySelectorAll(parts)].filter((e) => shows(e) && !e.closest('.sr-only'));
  const px = (v) => Math.round(v * 10) / 10;
  const off = new Set();
  const say = (e, what) => off.add(`${e.localName}${[...e.classList].map((c) => `.${c}`).join('')} "${e.textContent.trim().replace(/\s+/g, ' ').slice(0, 24)}" ${what}`);
  const probe = document.body.appendChild(document.createElement('i'));
  const colour = (token) => {
    probe.style.color = `var(${token})`;
    return getComputedStyle(probe).color;
  };
  const [fill, surface, go] = ['--ds-fill', '--ds-surface', '--ds-go'].map(colour);
  probe.remove();
  const ground = (e) => getComputedStyle(e).backgroundColor.replace(/^rgba\(.*, 0\)$/, 'none');
  const phone = width < 600;

  // The card's edges, and the columns: the pseudocode stands beside the bars from 1050px, and the list beside the 3D
  // model from 600px.
  const pad = (phone ? 16 : 24) + 1; // the card's padding, inside its edge
  const box = card.getBoundingClientRect();
  const [left, right] = [box.left + pad, box.right - pad];
  const beside = { 'algo-code': width >= 1050, 'steps-walk': !phone && all('.steps-rig').length > 0 };
  for (const e of all('.algo-code, .steps-walk')) if (e.getBoundingClientRect().left > left + 1 !== beside[e.className]) say(e, beside[e.className] ? 'is under its figure, not beside it' : 'is not on the edge of the text');
  const letter = (e) => {
    const texts = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const { data, parentElement } = texts.currentNode;
      if (!data.trim() || !shows(parentElement)) continue;
      const first = document.createRange();
      first.setStart(texts.currentNode, data.search(/\S/));
      first.setEnd(texts.currentNode, data.search(/\S/) + 1);
      return first.getBoundingClientRect();
    }
  };
  const column = (e) => e.closest('.algo-code, .steps-walk')?.getBoundingClientRect().left ?? left; // the edge of the text there
  const stood = [];
  for (const [by, [px0, parts]] of Object.entries(stands)) {
    for (const part of parts.split(', ')) {
      const seen = all(part);
      if (seen.length) stood.push(part);
      for (const e of seen) {
        const at = (by === 'words' ? letter(e) : e.getBoundingClientRect()).left - column(e);
        if (Math.abs(at - px0) > 1) say(e, `is ${px(at)}px from the edge of the text, not ${px0}`);
      }
    }
  }
  // Code runs from side to side of the card on a phone, its numbers on the edge of the text; else it stands on that edge.
  for (const e of all('.code-wrap')) {
    const { left: from, right: to } = e.getBoundingClientRect();
    const out = phone ? pad - 1 : 0;
    if (Math.abs(from - left + out) > 1 || Math.abs(to - right - out) > 1) say(e, `runs from ${px(from - left)}px to ${px(to - right)}px`);
  }
  if (phone) for (const e of all('.code-gutter .ln')) if (Math.abs(letter(e).left - left) > 1 && /^\d$/.test(e.textContent)) say(e, `is ${px(letter(e).left - left)}px from the edge of the text`);
  // Nothing goes past the text on the right but a row, which reaches 12px into both margins, and what is in a box that
  // scrolls.
  const row = (e) => {
    const { left: from, right: to } = e.getBoundingClientRect();
    return Math.abs(from - column(e) + 12) <= 1 && Math.abs(to - right - 12) <= 1;
  };
  for (const e of all('.body *, .band *, .acts *')) {
    const past = e.getBoundingClientRect().right - right;
    if (past <= 1 || e.closest('.code-wrap, .table-scroll > *, svg')) continue;
    let holds = e;
    while (holds !== card && !row(holds)) holds = holds.parentElement;
    if (past > 13 || holds === card) say(e, `goes ${px(past)}px past the edge of the text`);
  }

  // Every word is in one of the system's sizes, and code in its own: 15px, which is 14 in small text and as large as the
  // heading in one. On a touch screen what can be typed over is 16px, so the page does not zoom, and code to read beside
  // it is too.
  const size = (e) => [getComputedStyle(e).fontSize, getComputedStyle(e).lineHeight].join('/');
  for (const e of all('*')) {
    if (e.closest('svg') || ![...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.data.trim())) continue;
    const { fontSize, fontFamily, display } = getComputedStyle(e);
    if (!/monospace$/.test(fontFamily)) {
      if (!['22px/28px', '17px/26px', '14px/20px'].includes(size(e))) say(e, `is ${size(e)}`);
    } else if (display === 'inline' && !/monospace$/.test(getComputedStyle(e.parentElement).fontFamily)) {
      const line = getComputedStyle(e.parentElement).fontSize;
      if (fontSize !== ({ '17px': '15px' }[line] ?? line)) say(e, `is ${fontSize} in a line of ${line}`);
    } else {
      const want = e.closest('.algo-key') ? '14px/20px' : touch && e.matches('.code-edit, .code-alt, .ln, .code-guess') ? '16px/24px' : '15px/24px';
      if (size(e) !== want) say(e, `is ${size(e)}, not ${want}`);
    }
  }
  // What holds the work has no ground of its own, or one that goes with the look: never a dark box in a light look. (The
  // drawn figures, the marks and what is chosen have their colours.)
  // drawn figures, the marks and what is chosen have their colours. A 3D model, its names and the words in its corners are on the
  // paper it is drawn on, which goes with the look too.)
  const sheet = document.body.appendChild(Object.assign(document.createElement('i'), { style: 'background: var(--ds-paper)' }));
  const paper = getComputedStyle(sheet).backgroundColor;
  sheet.remove();
  const isLight = (colour) => colour.match(/[\d.]+/g).slice(0, 3).reduce((sum, v) => sum + Number(v), 0) > 380;
  if (isLight(paper) !== !isLight(getComputedStyle(document.body).color)) off.add(`the paper of the 3D model is ${paper} in this look`);
  for (const e of all('.body *')) {
    const inModel = e.closest('.rig-stage');
    if (!e.matches('.bar, .sw, .clip-stage, video, .seg, .disc, .btn, input[type="range"]') && !(inModel ? ['none', paper] : ['none', fill, surface]).includes(ground(e))) say(e, `is on ${ground(e)}`);
  }

  // What there is to press is as big as the system says. (Beside code the numbers are as tall as its lines. On touch those that
  // are underlined are buttons, and each button has a larger one under the code.)
  const least = touch ? 44 : 36;
  if (touch) {
    for (const e of all('.code-gutter .ln')) if (getComputedStyle(e).textDecorationLine === 'underline' && !e.matches('button')) say(e, 'is underlined and no button');
    for (const e of all('.code-gutter button')) {
      if (e.offsetHeight < 24 || e.offsetWidth < 24) say(e, `is ${e.offsetWidth} by ${e.offsetHeight}px`);
      if (!all('.line-notes .btn').some((larger) => larger.textContent === e.textContent)) say(e, 'has no larger button');
    }
  }
  for (const e of all('button:not(.ln), summary, select, textarea, input:not([type="radio"], [type="checkbox"], [type="file"]), .seg, .tick, a.btn-row, canvas')) {
    const { width: w, height: h } = e.getBoundingClientRect();
    if (w < least - 0.5 || h < least - 0.5) say(e, `is ${px(w)} by ${px(h)}px, under ${least}`);
  }

  // A button is never squeezed under its words: they stand between its paddings.
  for (const e of all('.btn, .seg')) {
    const { paddingLeft, paddingRight } = getComputedStyle(e);
    const { left: from, right: to } = e.getBoundingClientRect();
    const texts = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      if (!texts.currentNode.data.trim() || !shows(texts.currentNode.parentElement) || texts.currentNode.parentElement.closest('.sr-only')) continue;
      const words = document.createRange();
      words.selectNodeContents(texts.currentNode);
      const { left: first, right: last } = words.getBoundingClientRect();
      if (first < from + parseFloat(paddingLeft) - 1 || last > to - parseFloat(paddingRight) + 1) say(e, `is squeezed: ${px(first - from)}px before its words and ${px(to - last)} after`);
    }
  }

  // The card's heading and its foot are where a question's are: the foot at the card's end, once that is in view, since
  // where it sticks it stands at the view's end till then. On a phone in the chat a how-to with pictures has its buttons
  // in the list, at the end of the step in play, 24px before the next. One main button, the only thing in its green, and
  // one more beside it at most.
  if (Math.abs(card.querySelector('.card-title').getBoundingClientRect().top - box.top - pad) > 1) say(card.querySelector('.card-title'), `is ${px(card.querySelector('.card-title').getBoundingClientRect().top - box.top)}px from the top of the card, not ${pad}`);
  const [main, ...others] = all('.acts .btn-go, .acts .sec .btn').sort((a, b) => b.matches('.btn-go') - a.matches('.btn-go'));
  for (const e of all('*')) if (e !== main && ground(e) === go) say(e, 'is as green as the main button');
  const y0 = scrollY;
  scrollTo(0, document.documentElement.scrollHeight);
  const inPlay = width < 600 && main.closest('.step-list > li:has(> [aria-current="step"])');
  const [at, end, foot] = [main, card, inPlay || card].map((e) => e.getBoundingClientRect());
  scrollTo(0, y0);
  if (!main.matches('.btn-go') || Math.abs(end.right - at.right - pad) > 1 || Math.abs(foot.bottom - at.bottom - (inPlay ? 24 : pad)) > 1 || at.height !== (touch ? 48 : 44)) say(main, `is ${px(at.height)}px tall, ${px(end.right - at.right)}px from the card's side and ${px(foot.bottom - at.bottom)}px from the end of the ${inPlay ? 'step in play' : 'card'}`);
  if (others.length > 1) say(others[1], 'is a third button at the foot');
  return { off: [...off], stood };
}

// Pictures of the states, for the sheets that SHOTS saves. Each is taken once two in a row are alike: the browser's own
// ring turns over a clip for a moment after it has loaded.
const pictures = new Map();
async function picture(tab, frame) {
  let last = null;
  return until(async () => {
    const [before, png] = [last, await snap(tab, frame)];
    last = png;
    return before?.equals(png) && png;
  }, Boolean, 'a picture at rest');
}
for (const [place, { width, touch = false }] of Object.entries(PLACES)) {
  for (const theme of ['dark', 'light']) {
    test(`the work of every step at ${width}px, in Claude's ${theme} look: its parts on the card's edges, its words and code in the system's sizes on grounds of the look, easy to read and big enough to press`, { timeout: 420000 }, async (t) => {
      const off = new Map(); // what is off, with the first state it is seen in
      const stood = new Set();
      for (const [example, options, walk] of WALKS) {
        await lessonIn(example, { ...options, theme, place }, async (host) => {
          const see = async (name) => {
            const { tab, frame } = host;
            await host.settled();
            await tab.mouse.move(0, 0);
            const found = await frame.evaluate(measure, { width, touch, stands: STANDS });
            const { low } = await lowContrast(frame, '#cards, #next', CHATS[theme]);
            for (const part of found.stood) stood.add(part);
            for (const line of [...found.off, ...low]) if (!off.has(line)) off.set(line, `${name}: ${line}`);
            if (SHOTS) pictures.set(`${name}, ${place}, ${theme}`, await picture(tab, frame));
          };
          await walk({ ...host, see });
        });
      }
      for (const line of off.values()) t.diagnostic(line);
      assert.deepEqual([...off.values()], []);
      const parts = Object.values(STANDS).flatMap(([, list]) => list.split(', '));
      assert.deepEqual(parts.filter((part) => !stood.has(part)), touch ? [] : [LINE_NOTES], 'every part was seen');
    });
  }
}

// ---- The rules of one kind of step ---------------------------------------------------------------------------------------
// What the main button says as each step opens, and the button that leaves the step without its work. Where there is none,
// the Next line does, which names the step after it, and says "Skip to" while there is more to do in this one.
const OPENS = {
  quicksort: { run: ['Next move'], vs: ['Continue'] },
  'python-basics': { indexes: ['Continue'], 'predict-list': ['Run to check', 'Skip'], strlist: ['Continue'], loop: ['Continue'], squares: ['Check', 'Skip'], total: ['Check', 'Skip'], cards: ['Show the back', 'Skip the cards'] },
  'balisong-y2k': { parts: ['Continue'], move: ['Play'], how: ['Next'], 'you-vs-pro': ['Load my clip'] },
};
test('each step opens with the next thing to do as its main button, and can be left with one press', { timeout: 120000 }, async () => {
  for (const place of ['chat', 'phone']) {
    for (const [example, steps] of Object.entries(OPENS)) {
      await lessonIn(example, { place }, async ({ frame, card }) => {
        const { blocks } = results[example].result.structuredContent.lesson;
        for (const [id, [main, skip = null]] of Object.entries(steps)) {
          await goTo(frame, id);
          const after = blocks.findIndex((b) => b.id === id) + 2;
          assert.deepEqual([await label(frame), await nextLine(frame)], [main, skip ? null : `${main === 'Continue' ? 'Next' : 'Skip to'} ${after} ${blocks[after - 1].title}`], `${id}, ${place}`);
          if (skip) assert.ok(await button(card, skip).isVisible(), `${skip} on ${id}`);
        }
      });
    }
  }
});

test('the run fits a panel of 620 by 900px: Next move is in one place and the only thing filled from the first move to the last, and nothing over it moves; then the practice has the foot', { timeout: 120000 }, async () => {
  for (const theme of ['dark', 'light']) {
    await lessonIn('quicksort', { place: 'panel', theme }, async ({ frame, card, settled }) => {
      await goTo(frame, 'run');
      await settled();
      // Where each part of the run is, whether all of its card is in the window, and what on it is filled to be pressed.
      const seen = () =>
        card.evaluate((step) => {
          const place = (part) => ['left', 'top', 'width', 'height'].map((side) => Math.round(step.querySelector(part).getBoundingClientRect()[side]));
          const { top, bottom } = step.querySelector('.cell').getBoundingClientRect();
          return {
            whole: scrollY === 0 && top >= 0 && bottom <= innerHeight,
            places: Object.fromEntries(['.bars', '.algo-caption', '.algo-key', '.algo-controls button', '.algo-code', '.algo-folds', '.acts [data-primary]'].map((part) => [part, place(part)])),
            filled: [...step.querySelectorAll('button, summary, .seg')].filter((e) => e.checkVisibility() && !/, 0\)$/.test(getComputedStyle(e).backgroundColor)).map((e) => e.innerText.trim()),
          };
        });
      const first = await seen();
      assert.deepEqual([first.whole, first.filled], [true, ['Next move']], theme);
      for (let k = 1; k < run().steps.length; k++) {
        await press(frame);
        assert.deepEqual(await seen(), first, `${theme}, after move ${k}`);
      }
      await press(frame);
      assert.equal(await label(frame), 'Check', 'the last move opens the practice');
      assert.ok((await seen()).filled.every((words) => words !== 'Next move'));
    });
  }
});

// Which of a card's parts, by selector, the student can't see all of: one past an end of the window, or under what lies
// over the view there. That is the host's (on a phone Claude's message box lies over a full screen, under px of it) or
// the page's own (the card's foot, or the head, where it sticks).
async function outOfSight({ tab, card }, parts, under = 0) {
  const end = tab.viewportSize().height - under;
  const hidden = [];
  for (const name of parts) {
    const part = card.locator(name);
    const { y, height } = await part.boundingBox();
    const covered = await part.evaluate((e) => {
      const { left, top, bottom, width } = e.getBoundingClientRect();
      return [top + 2, bottom - 2].some((at) => !(e.closest('svg') ?? e).contains(document.elementFromPoint(left + width / 2, at)));
    });
    if (y < -1 || y + height > end + 1 || covered) hidden.push(name);
  }
  return hidden;
}
const MAIN = '.acts [data-primary]';

// In the chat the student sees the card through what Claude's header and message box leave: about 620px of a phone 844px
// tall. (A guess: it was not measured in Claude.)
test('in the chat on a phone the bars, what the move does and Next move are in one view of 620px all through every algorithm, with Larger text too, and Play brings the bars into view', { timeout: 240000 }, async () => {
  const input = [38, 81, 22, 48, 13, 69, 93, 14];
  for (const algorithm of Object.keys(ALGORITHMS)) {
    for (const choose of [[], ['Larger']]) {
      await lessonIn('quicksort', { place: 'phone', choose, change: { run: { algorithm, input } } }, async ({ tab, frame, card, settled }) => {
        const inSight = async (when, ...parts) => assert.deepEqual(await outOfSight({ tab, card }, parts), [], `${[algorithm, ...choose].join(', ')}, ${when}: out of sight`);
        const main = card.locator(MAIN);
        await goTo(frame, 'run');
        await settled();
        await tab.setViewportSize({ width: 390, height: 620 });
        // The button at the view's end, as a student who presses it again and again has it.
        await main.evaluate((button) => button.scrollIntoView({ block: 'end' }));
        const moves = trace(algorithm, input).steps.length;
        for (let k = 1; k < moves; k += 6) {
          await press(frame);
          await inSight(`after move ${k}`, '.bars', '.algo-note', MAIN);
          await main.evaluate((button, n) => { for (let i = 0; i < n; i++) button.click(); }, Math.min(5, moves - 1 - k));
        }
        // In a lower view, scrolled down to Play, the bars are above it.
        for (let k = 0; k < 5; k++) await button(card, 'Back').click();
        await tab.setViewportSize({ width: 390, height: 500 });
        await tab.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
        assert.ok((await card.locator('.bars').boundingBox()).y < 0, 'the bars are above the view');
        await button(card, 'Play').click();
        await inSight('while it plays', '.bars', '.algo-note');
      });
    }
  }
});

test('nothing under the caption and the count moves from move to move, however long they get, at every width and with Larger text, and the first line of the count is level with Back', { timeout: 240000 }, async () => {
  const eight = [38, 81, 22, 48, 13, 69, 93, 14];
  const runs = [['quick', eight], ['bubble', eight], ['quick', [...eight, 57, 5, 76, 31]]];
  const grew = new Set(); // the places where, in some run, the count comes to take another line
  for (const options of [{ place: 'full' }, { place: 'full', width: 1100 }, { place: 'panel', choose: ['Larger'] }, { place: 'phone', choose: ['Larger'] }, { place: 'phone', width: 320 }]) {
    for (const [algorithm, input] of runs) {
      await lessonIn('quicksort', { ...options, change: { run: { algorithm, input } } }, async ({ frame, card, settled }) => {
        await goTo(frame, 'run');
        await settled();
        const seen = await card.evaluate((step, last) => {
          const [from, main, said] = [step.getBoundingClientRect(), step.querySelector('.acts [data-primary]'), document.createRange()];
          const where = () => Object.fromEntries(['.algo-note', '.algo-key', '.count', '.algo-controls .btn', '.algo-code', '.algo-folds', '.acts'].map((part) => [part, Math.round(step.querySelector(part).getBoundingClientRect().top - from.top)]));
          const [first, lines] = [where(), new Set()];
          const moved = [];
          for (let k = 1; k < last; k++) {
            main.click();
            said.selectNodeContents(step.querySelector('.algo-controls .count'));
            lines.add(Math.round(said.getBoundingClientRect().height));
            for (const [part, top] of Object.entries(where())) if (top !== first[part]) moved.push(`${part} by ${top - first[part]}px at move ${k}`);
          }
          const [count, back] = [step.querySelector('.count'), step.querySelector('.algo-controls .btn').lastChild].map((words) => {
            said.selectNodeContents(words);
            const { top, bottom } = said.getClientRects()[0];
            return (top + bottom) / 2;
          });
          return { moved, grew: lines.size > 1, lower: count - back };
        }, trace(algorithm, input).steps.length);
        assert.deepEqual(seen.moved, [], `${JSON.stringify(options)}, ${algorithm} on ${input.length} numbers`);
        assert.ok(Math.abs(seen.lower) <= 1, `${JSON.stringify(options)}: the count is ${seen.lower}px lower than Back`);
        if (seen.grew) grew.add(options.place);
      });
    }
  }
  // (The widest card has room for the longest count on one line.)
  assert.deepEqual([...grew], ['panel', 'phone'], 'the count comes to take another line in the narrower places');
});

test('before the first move the caption sends the student only to buttons that are on the card: with the run at the foot and with its practice, whichever of the two the step opened on, and nothing over the folds moves between them', { timeout: 120000 }, async () => {
  for (const [i, place] of Object.keys(PLACES).entries()) {
    for (const start of [undefined, 'Test me first']) {
      await lessonIn('quicksort', { place, start, theme: ['dark', 'light'][i % 2] }, async ({ frame, card, settled }) => {
        if (!start) await goTo(frame, 'run');
        await settled();
        const seen = () =>
          card.evaluate((step) => {
            const from = step.querySelector('.bars').getBoundingClientRect().top;
            return {
              says: step.querySelector('.algo-note').innerText,
              ready: [...step.querySelectorAll('button')].filter((b) => b.checkVisibility() && !b.disabled).map((b) => b.innerText.trim()),
              places: ['.algo-caption', '.algo-key', '.algo-controls', '.algo-folds'].map((part) => Math.round(step.querySelector(part).getBoundingClientRect().top - from)),
            };
          });
        const states = [await seen()];
        for (const press of start ? ['Back to the run', 'Back to the practice'] : ['Try one yourself', 'Back to the run']) {
          await button(card, press).click();
          await settled();
          states.push(await seen());
        }
        // Every name a button has in one of them, the longest first: "Back to the run" is not Back.
        const names = [...new Set(states.flatMap((s) => s.ready))].filter(Boolean).sort((a, b) => b.length - a.length);
        for (const { says, ready, places } of states) {
          const named = says.match(new RegExp(`\\b(${names.join('|')})\\b`, 'g')) ?? [];
          assert.ok(named.length > 0 && named.every((name) => ready.includes(name)), `${place}: the caption says "${says}", and the card has ${ready.join(', ')}`);
          assert.deepEqual(places, states[0].places, `${place}: what is over the folds stays where it is`);
        }
        assert.equal(states[2].says, states[0].says);
      });
    }
  }
});

test("where the run's words wrap on a narrow phone, no line of its counts starts with the dot between two, in the line under the bars and in the comparisons each order of the same numbers took, and each mark of the key is level with the first line of what it means", { timeout: 60000 }, async () => {
  const { input } = run();
  const orders = { 'In order': [...input].sort((a, b) => a - b), Reversed: [...input].sort((a, b) => b - a) };
  const took = (numbers) => trace('quick', numbers).comparisons;
  const keyed = new Set(); // the lines what a mark means takes
  for (const options of [{ width: 320 }, { width: 360 }, {}, { choose: ['Larger'] }]) {
    await lessonIn('quicksort', { place: 'phone', ...options }, async ({ frame, card }) => {
      await goTo(frame, 'run');
      const key = await card.locator('.algo-key > li').evaluateAll((all) =>
        all.map((li) => {
          const words = document.createRange();
          words.selectNodeContents(li.lastChild);
          const [first, ...rest] = words.getClientRects();
          const mark = li.firstChild.getBoundingClientRect();
          return { means: li.textContent.trim(), lines: 1 + rest.length, lower: Math.round((mark.top + mark.bottom - first.top - first.bottom) / 2) };
        }),
      );
      assert.deepEqual(key.filter(({ lower }) => Math.abs(lower) > 1), [], `${JSON.stringify(options)}: marks not level with their words`);
      for (const { lines } of key) keyed.add(lines);
      await card.locator('.algo-more > summary').click();
      const wrapped = new Set();
      for (const [name, numbers] of Object.entries(orders)) {
        await button(card, name).click();
        // At each move to the end, the first sign of each line of both.
        const starts = await card.evaluate((step, moves) => {
          const [main, sign, found] = [step.querySelector('.acts [data-primary]'), document.createRange(), []];
          for (let k = 1; k <= moves; k++) {
            main.click();
            for (const words of ['.count', '.algo-runs']) {
              const texts = document.createTreeWalker(step.querySelector(words), NodeFilter.SHOW_TEXT);
              let [line, signs] = [-Infinity, ''];
              while (texts.nextNode()) {
                for (const { index, 0: said } of texts.currentNode.data.matchAll(/\S/g)) {
                  sign.setStart(texts.currentNode, index);
                  sign.setEnd(texts.currentNode, index + 1);
                  const { top } = sign.getBoundingClientRect();
                  if (top > line + 4) signs += said;
                  line = top;
                }
              }
              found.push([words, signs]);
            }
          }
          return found;
        }, trace('quick', numbers).steps.length);
        assert.deepEqual(starts.filter(([, signs]) => signs.includes('·')), [], `${JSON.stringify(options)}, ${name}: how the lines start`);
        for (const [words, signs] of starts) if (signs.length > 1) wrapped.add(words);
      }
      assert.equal(await card.locator('.algo-runs').textContent(), `${took(input)} comparisons when shuffled · ${took(orders['In order'])} in order · ${took(orders.Reversed)} reversed`);
      assert.deepEqual([...wrapped].sort(), ['.algo-runs', '.count'], `${JSON.stringify(options)}: both take a second line`);
    });
  }
  assert.deepEqual([...keyed].sort(), [1, 2], 'what a mark means takes a second line somewhere');
});

test("what a press in the run opens is in sight, clear of what lies over the view: the problem down to its box and Check, what a check and a hint say, a round's question and what its answer says, and at the end of a run its last words, or on another order the comparisons, with what to do next", { timeout: 300000 }, async () => {
  for (const [place, height, under] of [['phone', 844, 110], ['panel', 760, 0]]) {
    const inRun = (use) =>
      lessonIn('quicksort', { place, full: true, height }, async ({ tab, frame, card, setContext, settled }) => {
        setContext({ safeAreaInsets: { top: 0, right: 0, bottom: under, left: 0 } });
        await goTo(frame, 'run');
        const inSight = async (after, ...parts) => {
          await settled();
          assert.deepEqual(await outOfSight({ tab, card }, parts, under), [], `${place}, after ${after}: out of sight`);
        };
        await use(frame, card, inSight);
      });
    const [heading, q, box] = ['h3', '.q', 'input'].map((part) => `.algo-practice ${part}`);
    await inRun(async (frame, card, inSight) => {
      for (let k = 0; k < 6; k++) await press(frame);
      await button(card, 'Try one yourself').click();
      await inSight('Try one yourself', heading, q, box, MAIN);
      // From the largest down is never how a partition leaves the numbers.
      const numbers = (await card.locator(q).textContent()).match(/\[([\d, ]+)\]/)[1].split(', ').map(Number);
      await card.locator(box).fill(numbers.sort((a, b) => b - a).join(', '));
      await press(frame);
      assert.match(await card.locator('.band').textContent(), /^Not quite/);
      await inSight('a miss', box, '.band', MAIN);
      await button(card, 'Need a hint?').click();
      await inSight('a hint', box, '.band', MAIN);
      await press(frame);
      assert.equal(await label(frame), 'Check');
      await inSight('Try again', box, '.band', MAIN);
    });
    await inRun(async (frame, card, inSight) => {
      const more = card.locator('.algo-more > summary');
      const asked = card.locator('.algo-ask');
      await more.click();
      await card.getByRole('checkbox').check();
      await more.click();
      while (await asked.isHidden()) await press(frame);
      await inSight("a round's question", '.algo-ask');
      await asked.getByRole('button').first().click();
      await inSight('its answer', '.algo-ask', MAIN);
    });
    // Safari and Claude's iPhone app focus no button that is pressed, and what had the focus loses it.
    for (const unfocused of [false, true]) {
      await inRun(async (frame, card, inSight) => {
        if (unfocused) {
          await frame.evaluate(() =>
            addEventListener('mousedown', (e) => {
              if (!e.target.closest('button')) return;
              e.preventDefault();
              document.activeElement.blur();
            }),
          );
        }
        const toEnd = async () => {
          while ((await label(frame)) === 'Next move') await press(frame);
        };
        await toEnd();
        await inSight('the last move', '.algo-note', q, box, MAIN);
        await card.locator('.algo-more > summary').click();
        await button(card, 'In order').click();
        await card.locator('.algo-more > summary').click();
        await toEnd();
        await inSight('the last move on another order', '.algo-runs', MAIN);
      });
    }
  }
});

// The words under the bars name Next move then. More controls stands open between them, so on a phone they fill more than
// the window: Next move is at its end, and what fits over it is there.
test('In order, Reversed, New array, Start again, Back to the start, Back to the run and Watch it on this array each end with Next move in sight and the keyboard on it, under the bars where both fit', { timeout: 180000 }, async () => {
  for (const [place, height] of [['chat', 800], ['phone', 740], ['panel', 900]]) {
    await lessonIn('quicksort', { place, height }, async ({ tab, frame, card, settled }) => {
      if (place !== 'panel') await tab.setViewportSize({ width: PLACES[place].width + 20, height }); // with room for a scrollbar
      await goTo(frame, 'run');
      await card.locator('.algo-more > summary').click();
      // The button is pressed where the window starts, and where it ends.
      const starts = async (name, blocks, ready) => {
        for (const block of blocks) {
          const when = `${place}, ${name} at the window's ${block}`;
          await ready();
          await settled();
          await button(card, name).evaluate((b, block) => b.scrollIntoView({ block }), block);
          await button(card, name).click();
          await settled();
          assert.match(await card.locator('.algo-note').textContent(), /^Press Next move/, when);
          assert.equal(await frame.evaluate(() => document.activeElement.textContent), 'Next move', when);
          assert.deepEqual(await outOfSight({ tab, card }, ['.algo-note', MAIN]), [], `${when}: out of sight`);
          const bars = await outOfSight({ tab, card }, ['.bars']);
          const main = await card.locator(MAIN).boundingBox();
          if (place === 'phone') assert.ok(!bars.length || main.y + main.height > height - 20, `${when}: the bars are cut, though there is room under Next move`);
          else assert.deepEqual(bars, [], `${when}: out of sight`);
        }
      };
      for (const name of ['In order', 'Reversed', 'New array', 'Start again']) {
        await starts(name, ['start', 'end'], async () => {
          for (let k = 0; k < 2; k++) await press(frame);
        });
      }
      await starts('Back', ['start', 'end'], () => press(frame));
      await starts('Back to the run', ['start', 'end'], () => button(card, /^(Try one yourself|Back to the practice)$/).click());
      await starts('Watch it on this array', ['start'], async () => {
        await button(card, 'Back to the practice').click();
        // From the largest down, or with the last two the other way round, is never how a partition leaves the numbers.
        const numbers = (await card.locator('.algo-practice .q').textContent()).match(/\[([\d, ]+)\]/)[1].split(', ').map(Number).sort((a, b) => b - a);
        for (const wrong of [numbers, [...numbers.slice(0, -2), ...numbers.slice(-2).reverse()]]) {
          await card.locator('.algo-practice input').fill(wrong.join(', '));
          await press(frame); // Check
          if (wrong === numbers) await press(frame); // Try again
        }
      });
    });
  }
});

// The chat has a box of its own to write in, outside the page.
test('a run that has played to its end takes the student on to the practice, unless they write to Claude by then: the cursor stays in that box and the page where it is', { timeout: 90000 }, async () => {
  for (const writes of [false, true]) {
    await lessonIn('quicksort', { place: 'panel', height: 760, change: { run: { input: [5, 3, 1, 4] } } }, async ({ tab, frame, card, settled }) => {
      await tab.evaluate(() => {
        document.body.prepend(Object.assign(document.createElement('textarea'), { id: 'message' }));
        document.querySelector('#message').style = 'position: fixed; inset: 0 0 auto auto';
      });
      await goTo(frame, 'run');
      await card.locator('.algo-more > summary').click();
      await card.getByRole('radio', { name: 'Fast' }).click();
      await card.locator('.algo-more > summary').click();
      await button(card, 'Play').click();
      if (writes) await tab.locator('#message').click();
      await settled();
      const before = await frame.evaluate(() => scrollY);
      await until(() => label(frame), (words) => words === 'Check', 'the practice to have the foot');
      await settled();
      await tab.keyboard.type('why?');
      assert.equal(await tab.locator('#message').inputValue(), writes ? 'why?' : '');
      if (writes) assert.equal(await frame.evaluate(() => scrollY), before, 'the page moved');
      else assert.deepEqual(await outOfSight({ tab, card }, ['.algo-note', '.algo-practice .q', '.algo-practice input', MAIN]), []);
    });
  }
});

test("what a fold holds is in sight as it opens, clear of what lies over the view: all the lines of pseudocode, the run's other controls and how fast it is, the pro clip to compare with, and why a program prints what it does", { timeout: 120000 }, async () => {
  const steps = [
    ['quicksort', 'run', {}, async ({ frame }) => { for (let k = 0; k < 6; k++) await press(frame); }, { '.algo-lines': '.pseudo', '.algo-more': '.algo-more', '.algo-facts': '.algo-facts' }],
    ['balisong-y2k', 'you-vs-pro', {}, async () => {}, { '.pro-compare': '.pro-compare' }],
    ['python-basics', 'predict-list', { python: 'runs' }, async ({ frame, card }) => {
      await card.locator('.code-guess').fill('4 pear');
      await press(frame);
      await until(() => card.locator('.band').textContent(), (said) => /^Correct/.test(said), 'the result');
    }, { '.band details': '.band details' }],
  ];
  for (const [place, height, under] of [['phone', 844, 110], ['panel', 640, 0]]) {
    for (const [example, id, options, before, folds] of steps) {
      await lessonIn(example, { place, full: true, height, ...options }, async (host) => {
        const { tab, frame, card, setContext, settled } = host;
        setContext({ safeAreaInsets: { top: 0, right: 0, bottom: under, left: 0 } });
        await goTo(frame, id);
        await before(host);
        // Each is opened with those before it open: on a phone More controls has Time and memory after it.
        if (place === 'phone' && folds['.algo-facts']) assert.ok(!(await card.locator('.algo-facts').isVisible()), 'one fold less over the button');
        for (const [fold, held] of Object.entries(folds)) {
          await card.locator(`${fold} > summary`).click();
          await settled();
          assert.deepEqual(await outOfSight({ tab, card }, [held], under), [], `${place}, ${fold} open: out of sight`);
        }
      });
    }
  }
});

// A program may be 60 lines long. In the chat the window is the chat's, which scrolls the frame.
test("below a program longer than the view, a line's note is in sight when it opens, and what the program prints when it is run, with the main button; with an error what went wrong comes into view too", { timeout: 120000 }, async () => {
  const program = [...Array.from({ length: 40 }, (_, i) => `n${i + 1} = ${i + 1}`), 'for n in range(3):', "    print('row', n)"];
  for (const [place, full] of [['phone', true], ['panel', true], ['chat', false]]) {
    for (const [said, last, parts] of [['ran', [], ['.code-out', MAIN]], ['stopped', ['print(totl)'], ['.code-out', '.err-card', MAIN]]]) {
      await lessonIn('python-basics', { place, full, python: 'runs', change: { 'predict-copy': { task: 'run', code: [...program, ...last].join('\n') } } }, async ({ tab, frame, card, settled }) => {
        await goTo(frame, 'predict-copy');
        await openLine(card);
        await settled();
        assert.deepEqual(await outOfSight({ tab, card }, ['.line-card']), [], `${place}, once a line's note is open: out of sight`);
        assert.equal(await label(frame), 'Run');
        await press(frame);
        await until(() => card.locator('.code-out').isVisible(), Boolean, 'the output');
        await settled();
        assert.equal(await card.locator('.err-card').isVisible(), said === 'stopped');
        assert.deepEqual(await outOfSight({ tab, card }, parts), [], `${place}, once it ${said}: out of sight`);
      });
    }
  }
});

test('a check that waited for Python when it fails to load ends with what to do instead in view, and the button for it; under a student who is still typing nothing moves', { timeout: 90000 }, async () => {
  for (const [place, height] of [['chat', 640], ['phone', 740]]) {
    for (const waits of [true, false]) {
      await lessonIn('python-basics', { place }, async ({ tab, frame, card, settled, refuse }) => {
        await tab.setViewportSize({ width: PLACES[place].width + 20, height }); // with room for a scrollbar
        await goTo(frame, 'predict-list');
        await card.locator('.code-guess').fill('4 pear');
        await settled();
        await card.locator(MAIN).evaluate((b) => b.scrollIntoView({ block: 'end' }));
        if (waits) await press(frame);
        await until(() => card.locator('.status').innerText(), (words) => words === (waits ? 'Loading Python, then running…' : 'Loading Python… type your guess meanwhile.'), 'Python on its way');
        await settled();
        const before = await card.locator('.code-guess').boundingBox();
        await refuse();
        await until(() => label(frame), (words) => words === 'Check without running', 'Python not loaded');
        await settled();
        if (waits) assert.deepEqual(await outOfSight({ tab, card }, ['.py-down', MAIN]), [], `${place}: out of sight`);
        else assert.deepEqual(await card.locator('.code-guess').boundingBox(), before, `${place}: the box typed in stays where it is`);
      });
    }
  }
});

// Next is at the list's end, or at the view's, where the card's foot sticks there (system.md, Foot of a card): the step
// it opens may be far from it.
test('in a how-to longer than the view the step that Next or Previous opens comes into view, in the chat too, and Next with it where both fit, while a step pressed in the list stays where it is; its 3D model or its drawing keeps in sight where the page scrolls in its frame, over the list on a phone, else a model stands beside it with its buttons, in a low window too', { timeout: 240000 }, async () => {
  const { items } = blockOf('balisong-y2k', 'steps');
  const long = Array.from({ length: 12 }, (_, k) => items[k % items.length]);
  const flat = long.map(({ rig, t, ...item }) => item);
  for (const [place, full, model] of [['phone', true, true], ['panel', true, true], ['full', true, true], ['phone', true, false], ['panel', true, false], ['phone', false, true], ['chat', false, true], ['phone', false, false], ['chat', false, false]]) {
    await lessonIn('balisong-y2k', { place, full, change: { how: { items: model ? long : flat } } }, async ({ tab, frame, card, settled }) => {
      await goTo(frame, 'how');
      // In the chat the window is the chat's, which scrolls the frame, and the model beside the list goes with the page.
      if (!full) await tab.setViewportSize({ width: PLACES[place].width, height: 700 });
      const sticks = await card.locator('.acts').evaluate((foot) => getComputedStyle(foot).position === 'sticky');
      const stays = place === 'chat' ? [] : !model ? ['.steps-figure .doodle'] : place === 'phone' ? ['.steps-rig .rig-stage'] : ['.steps-rig .rig-stage', '.rig-acts'];
      const where = `${place}, ${full ? 'full screen' : 'in the chat'}, ${model ? 'with' : 'without'} the model`;
      const seen = async (after, ...parts) => {
        await settled();
        assert.deepEqual(await outOfSight({ tab, card }, [...stays, ...parts]), [], `${where}, ${after}: out of sight`);
      };
      const goes = async (name, k) => {
        await button(card, name).click();
        assert.equal(await card.locator('.step-list > li').evaluateAll((all) => all.findIndex((li) => li.querySelector('[aria-current="step"]')) + 1), k);
        await seen(`${name}, to step ${k}`, '.step-list li:has([aria-current="step"])', ...(sticks || k === long.length ? [MAIN] : []));
      };
      for (let k = 2; k <= long.length; k++) await goes('Next', k);
      for (const k of [11, 10, 9]) await goes('Previous', k);
      // On a phone the page brings the step under the model or the drawing, wherever it was pressed.
      if (place !== 'phone') {
        const row = card.locator('.step-list > li > button').nth(4);
        await row.evaluate((button) => button.scrollIntoView({ block: 'center' }));
        const { y } = await row.boundingBox();
        await row.click();
        await settled();
        assert.equal(Math.round((await row.boundingBox()).y - y), 0, `${where}: a step pressed in the list moved`);
      }
      await card.locator('.step-list > li > button').last().click();
      await press(frame);
      // Its button is off until a count is in the field, and comes into view with one (host-fix-frame.js, phone-5).
      await seen('at Try it', '.try-it input', ...(place === 'phone' && !full ? [] : [MAIN]));
    });
  }
  // A phone on its side, or a low window: the model is only as tall as leaves its buttons in sight beside the list, and
  // leaves with them at the list's end, one still over the other.
  await lessonIn('balisong-y2k', { place: 'full', height: 400, change: { how: { items: long } } }, async ({ tab, frame, card, settled }) => {
    await goTo(frame, 'how');
    await card.locator('.step-list > li').nth(5).evaluate((li) => li.scrollIntoView({ block: 'center' }));
    await settled();
    assert.deepEqual(await outOfSight({ tab, card }, ['.steps-rig .rig-stage', '.rig-acts']), [], 'in a view 400px tall, halfway down the list: out of sight');
    await frame.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await settled();
    const [model, acts] = [await card.locator('.steps-rig .rig-stage').boundingBox(), await card.locator('.rig-acts').boundingBox()];
    assert.ok(model.y + model.height <= acts.y, `at the page's end the buttons are under the model: ${JSON.stringify([model, acts])}`);
  });
});

test('the word over a bar is whole, inside the run and hides no number: it stands on its bar, or over the one beside it on a line down to its own', { timeout: 120000 }, async () => {
  const input = [38, 81, 22, 48, 13, 69, 93, 14, 57, 25, 76, 31]; // as many numbers as a lesson may give
  let raised = 0;
  for (const place of ['phone', 'panel']) {
    for (const algorithm of ['selection', 'insertion', 'quick']) {
      const moves = trace(algorithm, input).steps;
      await lessonIn('quicksort', { place, change: { run: { algorithm, input } } }, async ({ frame, card, settled }) => {
        await goTo(frame, 'run');
        await settled();
        const seen = await card.evaluate((step, last) => {
          const box = (e) => e.getBoundingClientRect();
          const meet = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
          const wrong = [];
          let [words, over] = [0, 0];
          for (let k = 1; k < last; k++) {
            step.querySelector('.acts [data-primary]').click();
            const tag = step.querySelector('.tag');
            if (!tag) continue;
            words++;
            const [word, run, slot] = [box(tag), box(step.querySelector('.bars')), tag.closest('.slot')];
            const say = (what) => wrong.push(`move ${k}: "${tag.textContent}" ${what}`);
            if ([word.left + 2, (word.left + word.right) / 2, word.right - 2].some((x) => document.elementFromPoint(x, (word.top + word.bottom) / 2) !== tag)) say('is cut');
            if (word.left < run.left - 0.5 || word.right > run.right + 0.5) say('goes past the run');
            for (const v of step.querySelectorAll('.bar .v')) if (meet(word, box(v))) say(`hides ${v.textContent}`);
            // The line fills what is between the word and its bar, but the space over the bar.
            const own = box(slot.querySelector('.bar'));
            const line = parseFloat(getComputedStyle(slot, '::after').height);
            if (Math.abs(own.top - word.bottom - line - 4) > 0.5) say(`is ${own.top - word.bottom}px over its bar, on a line of ${line}px`);
            if (line > 0) over++;
          }
          return { words, over, wrong };
        }, moves.length);
        assert.deepEqual(seen.wrong, [], `${algorithm}, ${place}`);
        assert.equal(seen.words, moves.slice(0, -1).filter((s) => s.tag).length);
        raised += seen.over;
      });
    }
  }
  assert.ok(raised > 0, 'some word was too wide for its bar');
});

test('without Python an answer is called sent once the chat took it and not checked before: on its step, in the recap, in the review and in what Claude is told', { timeout: 120000 }, async () => {
  for (const chat of Object.keys(TAKES)) {
    await lessonIn('python-basics', { only: ['predict-list'], python: 'fails', chat }, async ({ frame, card, bridge, seen }) => {
      let took = chat === 'takes';
      // The guess, checked without running, first on its step and then in the review.
      const guessed = async () => {
        await until(() => card.locator('.py-down').isVisible(), Boolean, 'Python not loaded');
        await card.locator('.code-guess').fill('4 pear');
        assert.equal(await label(frame), 'Check without running');
        await press(frame);
        await until(() => label(frame), (words) => words === 'Continue', 'the way on');
        assert.match(await message(), /This is my guess at what it prints\.\n```\n4 pear\n```/, chat);
      };
      // The message that went to the chat or, where none can, the text there to copy.
      const message = () => (took ? Promise.resolve(seen.messages.at(-1)) : frame.locator('#copy-text:visible').inputValue());
      const told = () => until(() => JSON.parse(seen.context.at(-1).replace(/^[^{]*/, '')), (now) => now.now.sentToCheck !== undefined, `${chat}: Claude told`);
      const skipped = () => [`code in "predict-list" #1 (Python didn't load: ${took ? 'sent to you to check' : 'not checked'})`];
      await goTo(frame, 'predict-list');
      await guessed();
      const first = await told();
      assert.deepEqual([first.now.sentToCheck, first.skipped], [took, skipped()], chat);

      await goTo(frame, 'recap');
      assert.match(await went(frame, 'step-predict-list'), took ? /^sent to Claude to check\b/ : /^not checked\b/, chat);
      if (!took) assert.doesNotMatch(await card.innerText(), /sent to/i, `${chat}: the recap`);
      await press(frame);
      assert.equal(await card.locator('.was').innerText(), 'Python didn’t load for this one. Try it now.', chat);
      // One the chat turned down before, it takes from the review.
      if (chat === 'refuses') {
        bridge.onmessage = async ({ content }) => (seen.messages.push(content.map((c) => c.text).join('\n')), {});
        took = true;
      }
      await guessed();
      assert.deepEqual((await told()).skipped, skipped(), `${chat}: after the review`);
      await goTo(frame, 'recap');
      await card.getByRole('button', { name: 'Practise more' }).click(); // beside Come back tomorrow, where the chat takes messages
      await until(message, (text) => text.includes('more practice') && text.includes(`, “Grow a list, then read its end”, which I ${took ? 'sent you to check' : 'couldn’t check without Python'}.`), `${chat}: what more practice is aimed at`);
    });
  }
});

test('what Python could not check is not called missed: not in the reminder, by Practise more, in a test or under Ask; the review can still settle it', { timeout: 240000 }, async () => {
  const guess = async (frame, card, words) => {
    await until(() => card.locator('.py-down').isVisible(), Boolean, 'Python not loaded');
    await card.locator('.code-guess').fill(words);
    await press(frame);
    await until(() => label(frame), (way) => way === 'Continue', 'the way on');
  };
  const NAMED = '“Grow a list, then read its end”, which I sent you to check.';
  const [first] = blockOf('python-basics', 'quiz').questions;
  const change = { check: { questions: [first] } };
  for (const missed of [false, true]) {
    await lessonIn('python-basics', { only: ['predict-list', ...(missed ? ['check'] : [])], change, python: 'fails' }, async ({ frame, card, seen }) => {
      const sent = async (what) => (await until(() => seen.messages, (all) => all.length === what, `message ${what}`)).at(-1);
      await goTo(frame, 'predict-list');
      await guess(frame, card, '4 pear');
      if (missed) {
        await goTo(frame, 'check');
        await give(card, first, false);
        await press(frame);
      }
      await goTo(frame, 'recap');
      await press(frame);
      await guess(frame, card, '4 pear');
      await press(frame);
      if (missed) await button(card, 'Skip').click();
      await until(() => label(frame), (way) => way === 'Come back tomorrow', 'the last card');
      const before = seen.messages.length;
      await press(frame); // Come back tomorrow: this chat has one way, a message
      const words = await sent(before + 1);
      assert.match(words, missed ? /Aim at what I missed, "What does [^"]*"\. And at what the lesson page could not check, "Grow a list/ : /then practice\. Aim at what the lesson page could not check, "Grow a list/);
      if (!missed) assert.doesNotMatch(words, /missed/);
      const aside = card.locator('.acts').getByText(missed ? 'On what you missed' : 'On what wasn’t checked', { exact: true });
      await until(() => aside.isVisible(), Boolean, 'what more practice is on');
      await button(card, 'Practise more').click();
      const more = await sent(before + 2);
      assert.ok(more.includes(missed ? ' Also ask me about step 1, ' : '. Aim at step 1, ') && more.includes(NAMED), more);
      assert.equal(/missed/.test(more), missed, more);
      await button(card, 'Test me').click();
      const test = await sent(before + 3);
      assert.ok(test.includes(' Also ask me about step 1, ') && test.includes(NAMED), test);
      assert.equal(/missed/.test(test), missed, test);
      await frame.locator('#ask-btn').click();
      const asks = await frame.locator('.ask-list:visible').innerText();
      assert.equal(asks.includes('Can you go over what I got wrong?'), missed, asks);
      await frame.locator('.ask-list:visible').getByText('What should I learn next?').click();
      const asked = await sent(before + 4);
      assert.ok(asked.includes('Python didn’t load, so nobody has checked step 1, “Grow a list, then read its end”.'), asked);
      assert.equal(asked.includes('I still have to put right step 2'), missed, asked);
    });
  }
  // Python is there by the review: right, and there is nothing to come back for; wrong, and it was missed.
  const untitled = { 'predict-list': { title: undefined, prompt: 'What does this program print?' } }; // a step without a name
  for (const right of [true, false]) {
    await lessonIn('python-basics', { only: ['predict-list'], python: 'fails', change: right ? undefined : untitled }, async ({ tab, frame, card, seen }) => {
      await goTo(frame, 'predict-list');
      await guess(frame, card, '4 pear');
      await goTo(frame, 'recap');
      await tab.unroute(/cdn\.jsdelivr\.net/);
      await servePython(tab);
      await press(frame);
      await button(card, 'Try again').click();
      await card.locator('.code-guess').fill(right ? '4 pear' : 'nothing');
      await until(() => label(frame), (way) => way === 'Run to check', 'Python', 40000);
      await press(frame);
      await until(() => label(frame), (way) => way !== 'Run to check', 'the answer checked', 40000);
      await goTo(frame, 'recap');
      if (right) return assert.equal(await label(frame), 'Practise more');
      assert.equal(await label(frame), 'Come back tomorrow');
      const before = seen.messages.length;
      await press(frame);
      const words = (await until(() => seen.messages, (all) => all.length === before + 1, 'the message')).at(-1);
      assert.match(words, /Aim at what I missed, "What does this program print\?"/);
      assert.doesNotMatch(words, /could not check/);
    });
  }
});

test('a missed code step says that it comes back at the end, once: with the first miss, and not in the review, where it is back', { timeout: 120000 }, async () => {
  const again = 'This exercise comes back at the end.';
  await lessonIn('python-basics', { python: 'runs', only: ['predict-copy', 'squares'] }, async ({ frame, card }) => {
    const band = () => card.locator('.band').textContent();
    const missed = (what) => until(band, (said) => said.startsWith('Not quite'), what, 40000);
    await card.locator('.code-guess').fill('a');
    await until(() => label(frame), (words) => words === 'Run to check', 'Python', 40000);
    await press(frame);
    assert.ok((await missed('the guess checked')).endsWith(again), await band());
    await goTo(frame, 'squares');
    await card.locator('.code-edit').fill('print(1)');
    await press(frame);
    assert.ok((await missed('the first miss')).endsWith(`Try once more, or take a hint. ${again}`), await band());
    await card.getByRole('button', { name: 'Need a hint?' }).click();
    await card.locator('.code-edit').fill('print(2)');
    await press(frame);
    assert.ok((await until(band, (said) => said.includes('The worked solution is there when you want it.'), 'the second miss')).startsWith('Not quite'));
    await goTo(frame, 'squares-0-review');
    await card.locator('.code-edit').fill('print(3)');
    await press(frame);
    assert.ok((await missed('the miss in the review')).endsWith('Try once more, or take a hint.'), await band());
  });
});

test("on a phone a line of 33 characters shows whole and on one row, in the iPhone's wider code font too: in code to read, to change and in another language, in the worked solution and in the review; a longer one scrolls, says so, and leaves the end of that line to read", { timeout: 120000 }, async () => {
  const line = 'def most_common(words, limit=10):';
  assert.equal(line.length, 33);
  const [short, long] = [line, `${line.slice(0, -2)}, rest=0):`].map((first) => `${first}\n    return words[:limit]\nprint(most_common(['a', 'b']))`);
  const bare = { also: undefined, notes: undefined, ask: undefined, hint: undefined };
  // Whether a box has room for a line of 33, its rows are the lines of its code, they show whole, and the box says there is
  // more of them: by its fade, which leaves the 32 characters before the last of that line clear, and by the note under it.
  const fits = (box) =>
    box.evaluate((e) => {
      const style = getComputedStyle(e);
      const one = Object.assign(document.createElement('span'), { textContent: '0'.repeat(100) });
      one.style.cssText = `font: ${style.fontSize} ${style.fontFamily}; font-size-adjust: ${style.fontSizeAdjust}`;
      document.body.append(one);
      const char = one.getBoundingClientRect().width / 100;
      one.remove();
      const [top, right, bottom, left] = ['Top', 'Right', 'Bottom', 'Left'].map((side) => parseFloat(style[`padding${side}`]));
      const rows = Math.round((e.scrollHeight - top - bottom) / parseFloat(style.lineHeight));
      const fade = parseFloat(getComputedStyle(e.closest('.code-wrap'), '::after').width) || 0;
      return { room: Math.floor((e.clientWidth - left - right) / char + 0.01) >= 33, rows: rows === (e.value ?? e.textContent).split('\n').length, whole: e.scrollWidth <= e.clientWidth, fade: fade > 0, clear: e.clientWidth - left - fade >= 32 * char, note: e.closest('.code-wrap').parentElement.querySelector('.code-more').checkVisibility() };
    });
  const whole = { room: true, rows: true, whole: true, fade: false, clear: true, note: false };
  const more = { ...whole, whole: false, fade: true, note: true };
  const change = {
    'predict-list': { ...bare, code: short, also: [{ language: 'Ruby', code: `${'x'.repeat(33)}\nend`, match: [{ python: 1, line: 1 }] }] },
    'predict-copy': { ...bare, code: long },
    squares: { ...bare, code: `${line}\n    pass`, solution: short },
    total: { ...bare, solution: long },
  };
  // The iPhone's own code font takes 0.618 of its size a character, where others take 0.6.
  for (const font of ["this machine's code font", "a code font as wide as the iPhone's"]) {
    await lessonIn('python-basics', { place: 'phone', python: 'runs', only: ['predict-list', 'predict-copy', 'squares', 'total'], change }, async ({ frame, card }) => {
      if (font.includes('iPhone')) {
        await frame.addStyleTag({ content: "@font-face { font-family: wide; src: local('DejaVu Sans Mono'); size-adjust: 102.7%; } :root { --font-mono: wide; }" });
        assert.deepEqual(await frame.evaluate(async () => (await document.fonts.load('16px wide')).map((face) => face.status)), ['loaded']);
      }
      const says = (box, how, what) => until(() => fits(box), (now) => isDeepStrictEqual(now, how), `${what}, in ${font}`);
      const guessed = async () => {
        await card.locator('.code-guess').fill('a');
        await press(frame);
        await until(() => label(frame), (words) => words === 'Continue', 'the guess checked', 40000);
      };
      await goTo(frame, 'predict-list');
      await says(card.locator('.code-edit'), whole, 'code to read');
      await card.getByRole('tab', { name: 'Ruby', exact: true }).click();
      await says(card.locator('.code-alt'), whole, 'code in another language');
      await guessed();
      await goTo(frame, 'predict-copy');
      await says(card.locator('.code-edit'), more, 'a line of 41 characters to read');
      await guessed();
      // The worked solution, after two misses and beside one's own that matched.
      await goTo(frame, 'squares');
      await says(card.locator('.code-edit'), whole, 'code to change');
      await card.locator('.code-edit').fill(`${line}\n    return 0`);
      for (const last of ['Try once more. This exercise comes back at the end.', 'The worked solution is there when you want it.']) {
        await press(frame);
        await until(() => card.locator('.band').textContent(), (said) => said.endsWith(last), 'a miss');
      }
      await button(card, 'Show solution').click();
      await says(card.locator('.code-show'), whole, 'the worked solution');
      await goTo(frame, 'total');
      await card.locator('.code-edit').fill(long);
      await press(frame);
      await card.locator('.band summary').click();
      await says(card.locator('.code-show'), more, 'a line of 41 characters in the solution to compare with');
      // The review asks why the program printed that.
      for (const [id, how] of [['predict-list', whole], ['predict-copy', more]]) {
        await goTo(frame, `${id}-0-review`);
        await says(card.locator('.code-show'), how, `the program of ${id} in the review`);
      }
    });
  }
});

// Scrollbars take room in this browser, as they do on Windows.
test('a code box scrolls sideways only: a line too long for it brings no bar at its side and leaves each number level with its line, and the room its bar takes goes with that line', { timeout: 60000 }, async () => {
  for (const place of Object.keys(PLACES)) {
    await lessonIn('python-basics', { place }, async ({ frame, card, settled }) => {
      await goTo(frame, 'total');
      const box = card.locator('.code-edit');
      const read = async (code) => {
        await box.fill(code);
        await settled();
        return box.evaluate((e) => {
          e.scrollTop = 99;
          const [numbers, style] = [e.closest('.code-wrap').querySelector('.code-gutter'), getComputedStyle(e)];
          const end = e.getBoundingClientRect().top + parseFloat(style.paddingTop) + e.value.split('\n').length * parseFloat(style.lineHeight) - e.scrollTop;
          return { bar: e.offsetHeight > e.clientHeight, atItsSide: e.offsetWidth - e.clientWidth, down: e.scrollTop, lower: Math.round(numbers.lastChild.getBoundingClientRect().bottom - end), spare: Math.round(e.clientHeight - e.scrollHeight), height: e.offsetHeight };
        });
      };
      const fine = { atItsSide: 0, down: 0, lower: 0, spare: 0 };
      const { height, ...short } = await read('total = 0\nprint(total)');
      assert.deepEqual(short, { bar: false, ...fine }, `${place}: two short lines`);
      const { height: taller, ...long } = await read(`total = ${'1 + '.repeat(60)}1\nprint(total)`);
      assert.deepEqual(long, { bar: true, ...fine }, `${place}: a line too long for the box`);
      assert.ok(taller > height, `${place}: the bar has room of its own`);
      assert.deepEqual(await read('total = 0\nprint(total)'), { height, ...short }, `${place}: short lines again`);
    });
  }
});

test("a drawing's labels are the page's small text at every width, one pixel to one, and the drawing fits again when only its height may change", { timeout: 60000 }, async () => {
  // A tall drawing: in the chat it is at most 280px tall, and 360 in full screen.
  const mast = { view: [60, 100], shapes: [{ id: 'mast', kind: 'rect', at: [25, 4], size: [10, 92] }, { id: 'boom', kind: 'path', points: [[35, 70], [58, 70]] }], labels: [{ on: 'mast', text: 'mast', side: 'left' }, { on: 'boom', text: 'boom', side: 'below' }], highlight: [], numbered: [] };
  await lessonIn('balisong-y2k', { place: 'phone', change: { parts: mast } }, async ({ tab, frame, card, settled }) => {
    await goTo(frame, 'parts');
    const drawn = () =>
      card.locator('svg.doodle').evaluate((svg) => {
        const { width, height } = svg.getBoundingClientRect();
        const [, , w] = svg.getAttribute('viewBox').split(' ').map(Number);
        return { height: Math.round(height), scale: Math.round((100 * width) / w) / 100, labels: [...svg.querySelectorAll('.label text')].map((t) => getComputedStyle(t).fontSize) };
      });
    const small = { scale: 1, labels: ['14px', '14px'] };
    await settled();
    const { height: inChat, ...rest } = await drawn();
    assert.deepEqual(rest, small);
    assert.ok(inChat <= 280 && inChat > 260, `in the chat it is ${inChat}px tall`);
    await tab.setViewportSize({ width: 390, height: 780 });
    await frame.locator('#full-btn').click();
    const { height, ...after } = await until(drawn, (d) => d.height > 280, 'the taller drawing');
    assert.deepEqual(after, small);
    assert.ok(height <= 360, `in full screen it is ${height}px tall`);
    for (const width of [620, 717, 1280]) {
      await setWidth(tab, frame, width);
      const { height: tall, ...at } = await drawn();
      assert.deepEqual(at, small, `at ${width}px`);
      assert.ok(tall > 340 && tall <= 360, `at ${width}px it is ${tall}px tall`);
    }
  });
});

// The drawings of five lessons that Claude wrote, and a few everyday ones: a tree, a stack, a house.
const DRAWINGS = JSON.parse(readFileSync(new URL('../test/drawings.json', import.meta.url), 'utf8')).map((d) => ({ type: 'diagram', title: d.id, ...d }));
test("in the drawings of real lessons every label is whole, clear of the shapes' lines and of each other, and in its shape, on a line into it or, a line's name, right by it, only a line into a shape has a dot, and no line runs through a word: in the chat on a phone, with Larger text there, in full screen, in the panel and in the chat on a computer", { timeout: 240000 }, async () => {
  for (const options of [{ place: 'phone' }, { place: 'phone', choose: ['Larger'] }, { place: 'phone', full: true }, { place: 'panel' }, { place: 'chat' }]) {
    await lessonIn('quicksort', { ...options, blocks: DRAWINGS }, async ({ frame, card }) => {
      for (const { id, shapes, labels } of DRAWINGS) {
        await goTo(frame, id);
        const open = shapes.filter((s) => s.kind === 'arrow' || (s.kind === 'path' && !s.closed)).map((s) => s.id);
        const { faults, scale, ...drawn } = await card.locator('svg.doodle').evaluate((svg, open) => {
          // Points along a line of the drawing, on the screen; and whether one is in a box, or up to by px outside it.
          const along = (path) => {
            const [long, m] = [path.getTotalLength(), path.getScreenCTM()];
            return Array.from({ length: Math.ceil(long / 2) + 1 }, (_, i) => path.getPointAtLength(Math.min(long, i * 2)).matrixTransform(m));
          };
          const isIn = ({ x, y }, box, by = 0) => x > box.left - by && x < box.right + by && y > box.top - by && y < box.bottom + by;
          const all = [...svg.querySelectorAll('.label')].map((g) => {
            const lines = [...g.querySelectorAll('tspan')].map((line) => {
              const range = document.createRange();
              range.selectNodeContents(line);
              const { left, right, top, bottom, height } = range.getBoundingClientRect();
              return { left, right, top: top + height * 0.2, bottom: bottom - height * 0.2 }; // its letters, without the blank over and under them
            });
            const leader = g.querySelector('.leader');
            const [first, last] = [lines[0], lines.at(-1)];
            return { says: g.textContent, open: open.includes(g.dataset.label), shape: svg.querySelector(`[data-shape="${g.dataset.label}"]`), lines, leader: leader && along(leader), dot: g.querySelector('.dot') !== null, middle: new DOMPoint((first.left + first.right) / 2, (first.top + last.bottom) / 2) };
          });
          const ink = [...svg.querySelectorAll('.shape .line')].flatMap(along);
          const room = svg.getBoundingClientRect();
          const faults = [];
          for (const a of all) {
            const ends = a.leader?.at(-1) ?? a.middle;
            const fill = a.shape.querySelector('.fill');
            // A line's own name has no pointer where it is right by the line.
            const by = a.open && !a.leader && [...a.shape.querySelectorAll('.line')].flatMap(along).some((p) => a.lines.some((line) => isIn(p, line, 20)));
            if (!by && !isIn(ends, a.shape.getBoundingClientRect(), 3)) faults.push(`"${a.says}" is not in its shape, and no line leads there`);
            if (a.dot && a.open) faults.push(`"${a.says}" has a dot on its line, which reads as a point`);
            if (!a.leader && fill?.isPointInFill(a.middle.matrixTransform(fill.getScreenCTM().inverse()))) faults.push(`"${a.says}" has hatching behind it`);
            for (const line of a.lines) {
              if (line.left < room.left - 1 || line.right > room.right + 1 || line.top < room.top - 1 || line.bottom > room.bottom + 1) faults.push(`"${a.says}" is cut off`);
              if (ink.some((p) => isIn(p, line))) faults.push(`"${a.says}" is on the drawing`);
              for (const b of all.filter((other) => other !== a)) {
                if (b.lines.some((other) => line.left < other.right && other.left < line.right && line.top < other.bottom && other.top < line.bottom)) faults.push(`"${a.says}" is on "${b.says}"`);
                if (b.leader?.some((p) => isIn(p, line))) faults.push(`the line of "${b.says}" runs through "${a.says}"`);
              }
            }
          }
          return { faults, words: all.length, scale: Math.round(svg.getScreenCTM().a * 100) / 100, size: getComputedStyle(svg.querySelector('text')).fontSize };
        }, open);
        const where = `${id}, ${JSON.stringify(options)}`;
        assert.deepEqual(faults, [], where);
        assert.deepEqual(drawn, { words: labels.length, size: options.choose ? '17.5px' : '14px' }, where);
        // Boxes with arrows may be shown a little smaller for their names to be in them.
        assert.ok(scale === 1 || (['counts', 'joins', 'swim-lanes'].includes(id) && scale >= 0.86 && scale < 1), `${where}: at ${scale} of its size`);
      }
    });
  }
});

// Five boxes in a row that takes two ways, with names too long for a phone: it scrolls sideways there.
const BOXES = { asked: [4, 34, 'Requirements'], planned: [56, 34, 'Specification'], built: [108, 10, 'Implementation'], tested: [108, 58, 'Documentation'], delivered: [156, 34, 'Maintenance'] };
const JOINS = [[[44, 45], [56, 45]], [[96, 42], [108, 24]], [[96, 48], [108, 66]], [[148, 24], [156, 40]], [[148, 66], [156, 50]]];
const WAY = {
  type: 'diagram',
  id: 'way',
  title: 'The way of the work',
  view: [200, 90],
  shapes: [...Object.entries(BOXES).map(([id, [x, y]]) => ({ id, kind: 'rect', at: [x, y], size: [40, 22] })), ...JOINS.map((points, i) => ({ id: `to${i}`, kind: 'arrow', points }))],
  labels: [...Object.entries(BOXES).map(([on, [, , text]]) => ({ on, text })), { on: 'to1', text: 'code', side: 'above' }, { on: 'to2', text: 'text', side: 'below' }],
};
test('boxes and arrows with names too long for a phone scroll sideways: the edge fades while there is more, and the step’s part comes into sight', { timeout: 60000 }, async () => {
  const steps = { type: 'steps', id: 'walk', title: 'From one to the next', diagram: 'way', items: [{ text: 'Ask.', highlight: ['asked'] }, { text: 'Hand it over.', highlight: ['delivered'] }], sources: [1] };
  await lessonIn('quicksort', { place: 'phone', blocks: [WAY, steps] }, async ({ frame, card, settled }) => {
    const seen = (id) =>
      card.locator('.drawing').evaluate((box, on) => {
        const [room, part] = [box, box.querySelector(`[data-shape="${on}"]`)].map((e) => e.getBoundingClientRect());
        // The hand runs a little past the corners of a box.
        const size = parseFloat(getComputedStyle(box.querySelector('text')).fontSize) * box.querySelector('svg').getScreenCTM().a;
        return { part: part.left > room.left - 6 && part.right < room.right + 6, more: box.classList.contains('more'), size: Math.round(size * 10) / 10 };
      }, id);
    for (const id of ['way', 'walk']) {
      await goTo(frame, id);
      await settled();
      assert.deepEqual(await seen('asked'), { part: true, more: true, size: 14 }, `${id}: the first box`);
      assert.equal((await seen('delivered')).part, false, `${id}: the last box is out of sight`);
      assert.ok(await frame.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth), 'the page itself does not scroll sideways');
    }
    await press(frame);
    await until(() => seen('delivered'), (now) => now.part && !now.more, 'the box of the second step, at the end of the drawing');
  });
});

test('a drawing that scrolls sideways and stays over its list on a phone covers what goes by under it, where it fades out too', { timeout: 60000 }, async () => {
  const text = 'It is a box in a row, or two of a row. '.repeat(4); // short words, so that its lines go to the edge
  const steps = { type: 'steps', id: 'walk', title: 'From one to the next', diagram: 'way', items: Array.from({ length: 9 }, () => ({ text })), sources: [1] };
  for (const theme of ['light', 'dark']) {
    await lessonIn('quicksort', { place: 'phone', full: true, height: 780, theme, blocks: [WAY, steps] }, async ({ tab, frame, card, settled }) => {
      await goTo(frame, 'walk');
      await settled();
      const box = card.locator('.drawing');
      const seen = async () => ({ stuck: await box.evaluate((b) => b.classList.contains('stuck')), png: await tab.screenshot({ clip: await box.boundingBox() }) });
      const views = [];
      for (const y of [300, 311, 322]) {
        await frame.evaluate((to) => scrollTo(0, to), y);
        await settled();
        views.push(await seen());
      }
      for (const { stuck, png } of views) assert.deepEqual([stuck, png.equals(views[0].png)], [true, true], `${theme}: the same picture, whatever is under it`);
      // Its bar has the room under the lowest names, and lies on none of them.
      const under = await box.locator('.pan').evaluate((pan) => pan.getBoundingClientRect().top + pan.clientHeight - pan.querySelector('svg').getBoundingClientRect().bottom);
      assert.ok(under >= 7.5, `${theme}: ${under}px under the drawing`);
      // At either end it fades only where there is more of it.
      const fades = () => box.evaluate((b) => ['before', 'more'].map((side) => b.classList.contains(side)));
      assert.deepEqual(await fades(), [false, true]);
      await box.locator('.pan').evaluate((pan) => (pan.scrollLeft = 40));
      await until(fades, (now) => now[0] && now[1], 'a fade at both edges');
      await box.locator('.pan').evaluate((pan) => (pan.scrollLeft = pan.scrollWidth));
      await until(fades, (now) => now[0] && !now[1], 'a fade at the left alone');
    });
  }
});

test('a question about the parts of a drawing wider than the phone shows the part it asks for: that of the first list still open, then that of the list the student is on, which is lit; in the review too', { timeout: 60000 }, async () => {
  const targets = ['delivered', 'asked', 'built'];
  const names = { type: 'quiz', id: 'names', title: 'Name the boxes', questions: [{ kind: 'label', q: 'Three boxes have lost their names. Put them back.', diagram: 'way', targets }], sources: [1] };
  const lessonAt = (options, use) => lessonIn('quicksort', { full: true, height: 780, blocks: [WAY, names], ...options }, async (host) => {
    // Which of the parts asked for are whole in sight, with their numbers, clear of the fade; and which are lit.
    const drawn = () =>
      host.card.locator('.drawing').evaluate((box, targets) => {
        const [room, faded] = [box.querySelector('.pan').getBoundingClientRect(), (side) => (box.classList.contains(side) ? 32 : 0)];
        const parts = (kind) => (id) => box.querySelector(`[data-${kind}="${id}"]`);
        const inSight = (g) => g.getBoundingClientRect().left >= room.left + faded('before') && g.getBoundingClientRect().right <= room.right - faded('more');
        return { sight: targets.filter((id) => ['shape', 'label'].every((kind) => inSight(parts(kind)(id)))), lit: targets.filter((id) => parts('shape')(id).matches('.lit') && parts('label')(id).matches('.lit')) };
      }, targets);
    const shows = async (when, id, { lit = false } = {}) => {
      const now = await until(drawn, ({ sight }) => sight.includes(id), `${id} in sight ${when}`);
      assert.deepEqual(now.lit, lit ? [id] : [], when);
      return now.sight;
    };
    await goTo(host.frame, 'names');
    await host.settled();
    await use({ ...host, shows, lists: host.card.locator('select') });
  });
  await lessonAt({ place: 'phone' }, async ({ frame, card, shows, lists }) => {
    assert.ok(!(await shows('to start with', 'delivered')).includes('asked'), 'the drawing is wider than the phone');
    await lists.nth(1).focus();
    await shows('on the second list', 'asked', { lit: true });
    await lists.nth(1).selectOption({ index: 1 });
    await shows('once a name is picked there, for the first list', 'delivered');
    for (const k of [0, 2]) await lists.nth(k).selectOption({ index: 1 });
    await press(frame); // Check: all of one name, so two are wrong
    await until(() => label(frame), (t) => t === 'Try again', 'the check');
    for (const [k, id] of targets.entries()) {
      await card.locator('.label-picks .key').nth(k).click({ force: true }); // its list is off by now
      await shows('at a press on its row, once checked', id);
    }
    await press(frame); // Try again
    const open = await lists.evaluateAll((all) => all.findIndex((list) => !list.disabled));
    await shows('at another try, on the first list that is open', targets[open], { lit: true });
    await button(card, 'Show answer').click();
    while (!/-review$/.test(await at(frame))) await press(frame);
    await shows('in the review', 'delivered');
    await lists.nth(1).focus();
    await shows('on the second list there', 'asked', { lit: true });
  });
  // With a keyboard the names go by in the list as the arrows pick them: the part stays.
  await lessonAt({ place: 'panel', width: 390 }, async ({ shows, lists }) => {
    await lists.nth(1).focus();
    await lists.nth(1).selectOption({ index: 2 });
    await shows('while the list has the keyboard', 'asked', { lit: true });
  });
});

// Whether the drawing of a how-to stays in view: over the list ('pinned'), beside it ('alongside'), or not.
const stays = (card) => card.locator('.steps-figure').evaluate((figure) => ['pinned', 'alongside'].find((name) => figure.classList.contains(name)) ?? false);
// Two lines wide, or more, beside the list.
const SAYS = 'Read it from left to right. Each arrow has the share of the people in the box before it, and each box has how many of them that is.';
// The same once the page is told of its window's size again, which has not changed.
const tick = async (frame, card) => {
  await frame.evaluate(() => dispatchEvent(new Event('resize')));
  return stays(card);
};
// A tree of ten arrows and boxes, as high as wide on a phone; each step is about one or two of its boxes.
test('in a how-to over a drawing the parts that light up are in sight with the words of the step: under the head while the list goes by, and in the chat on a phone right over the step; in a low view the words come first', { timeout: 180000 }, async () => {
  const tree = { ...DRAWINGS.find((d) => d.id === 'counts'), id: 'tree', step: false, text: SAYS };
  const boxes = tree.shapes.filter((s) => s.kind === 'rect').map((s) => s.id);
  const text = 'Take the share of these people that is in the box beside it, and write down how many of them there are.';
  const steps = { type: 'steps', id: 'walk', title: 'From one to the next', diagram: 'tree', items: [...boxes, boxes[1]].map((id) => ({ text, highlight: [id], why: 'You can add people up.' })), sources: [1] };
  const current = '.step-list li:has([aria-current="step"]) > .btn-row';
  for (const [place, full, height] of [['phone', true, 780], ['phone', false, 780], ['panel', true, 900], ['full', true, 700], ['phone', true, 420]]) {
    await lessonIn('quicksort', { place, full, height, theme: 'light', blocks: [tree, steps] }, async ({ tab, frame, card, settled }) => {
      if (!full) await tab.setViewportSize({ width: PLACES[place].width, height });
      const where = `${place}, ${full ? 'full screen' : 'in the chat'}, ${height}px`;
      const low = height < 500;
      const seen = async (when) => {
        await settled();
        assert.deepEqual(await outOfSight({ tab, card }, [current, ...(low ? [] : ['.steps-figure .shape.lit'])]), [], `${where}, ${when}: out of sight`);
      };
      if (!low) await seen('step 1'); // else the card is seen from its top
      for (let k = 2; k <= steps.items.length; k++) {
        await press(frame);
        await seen(`step ${k}`);
      }
      await button(card, 'Previous').click();
      await seen('back a step');
      assert.equal(await card.locator('.steps-figure .caption').innerText(), SAYS, 'what to notice in it stands under it');
      const within = await card.locator('.steps-figure').evaluate((figure) => { const text = document.createRange(); text.selectNodeContents(figure.querySelector('.caption')); return Math.max(...[...text.getClientRects()].map((r) => r.right)) - figure.querySelector('.drawing').getBoundingClientRect().right; });
      assert.ok(within <= 1, `${where}: the text under the drawing goes ${within}px past it, over the list`);
      if (full) assert.equal(await stays(card), low ? false : place === 'full' ? 'alongside' : 'pinned', `${where}: it stays where there is room for the words under it, or beside it`);
      if (place !== 'phone' || !full || low) return;
      // It stays or goes by the window's height alone, not by whether it stayed a moment ago.
      const at = async (high) => {
        await tab.evaluate((h) => (document.getElementById('f').style.height = `${h}px`), high);
        await until(() => frame.evaluate(() => innerHeight), (h) => h === high, `a window ${high}px high`);
        await settled();
        return stays(card);
      };
      let [least, most] = [420, height]; // it goes at the one and stays at the other
      while (most - least > 1) {
        const high = Math.floor((least + most) / 2);
        if (await at(high)) most = high;
        else least = high;
      }
      for (const [high, it] of [[most, 'pinned'], [least, false], [most, 'pinned']]) {
        assert.equal(await at(high), it, `${high}px`);
        for (const time of ['once', 'twice']) assert.equal(await tick(frame, card), it, `${high}px, told of its size ${time} more`);
      }
    });
  }
});

test('a drawing shows wherever a lesson puts one: by itself, with steps and stages, on the back of a card, in an answer and in a question about its parts; the parts a step or an answer is about are lit, and the rest step back', { timeout: 60000 }, async () => {
  const { shapes, labels } = results['python-basics'].result.structuredContent.lesson.blocks.find((b) => b.id === 'alias');
  const [one, two] = shapes.map((s) => s.id);
  const words = labels.map((l) => l.text);
  const lit = { diagram: 'alias', highlight: [one] };
  const change = {
    strlist: { type: 'steps', columns: undefined, rows: undefined, diagram: 'alias', items: [{ text: 'Make a list.', highlight: [one] }, { text: 'Name it again.', highlight: [two] }] },
    loop: { stages: blockOf('python-basics', 'cycle').stages.map((s) => ({ ...s, ...lit })) },
    check: { questions: [{ kind: 'predict', q: 'What is `b` after `b = a`?', options: ['A copy of the list', 'The same list'], answer: 1, why: ['It copies nothing.', null], reveal: lit }, { kind: 'label', q: 'Name the parts.', diagram: 'alias', targets: [one, two] }] },
    cards: { cards: [{ front: 'What does `b = a` copy?', back: 'Nothing.', ...lit }, { front: 'Is `a` changed?', back: 'No.' }] },
  };
  await lessonIn('python-basics', { place: 'phone', change }, async ({ frame, card }) => {
    // The one drawing on the card, drawn a pixel for a pixel inside its part: its words, what is lit, and whether the rest
    // steps back.
    const drawn = () =>
      card.locator('svg.doodle:visible').evaluateAll((all) =>
        all.map((svg) => {
          const [box, room] = [svg, svg.closest('.body, .band')].map((e) => e.getBoundingClientRect());
          // How far a shape's ink is from its ground, as the student sees it: paler is nearer.
          const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
          const seen = (colour) => {
            pen.fillStyle = colour;
            pen.fillRect(0, 0, 1, 1);
            return [...pen.getImageData(0, 0, 1, 1).data];
          };
          const paint = (e, value) => {
            const probe = e.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'g'));
            probe.style.color = value;
            const colour = seen(getComputedStyle(probe).color);
            probe.remove();
            return colour;
          };
          const ink = (e) => Math.hypot(...paint(e, 'var(--ink)').map((v, k) => v - paint(e, 'var(--ds-surface)')[k]));
          const rest = [...svg.querySelectorAll('.shape:not(.lit)')];
          return {
            whole: box.height > 60 && box.left > room.left - 1 && box.right < room.right + 1 && Math.abs(box.width - svg.viewBox.baseVal.width) < 1,
            words: [...svg.querySelectorAll('.label')].map((l) => [l.dataset.label, l.querySelector('text').textContent.trim()]).sort(),
            lit: [...svg.querySelectorAll('.shape.lit')].map((g) => g.dataset.shape),
            back: rest.length > 0 && rest.every((g) => ink(g) < 0.65 * ink(svg) && getComputedStyle(g).opacity === '1'),
          };
        }),
      );
    const says = labels.map((l, i) => [l.on, words[i]]).sort();
    const shows = async (where, want) => {
      await until(async () => JSON.stringify(await drawn()), (now) => now === JSON.stringify([{ whole: true, words: says, lit: [], back: false, ...want }]), `the drawing ${where}`);
    };
    await goTo(frame, 'alias');
    await shows('by itself', {});
    await goTo(frame, 'strlist');
    await shows('with the first step', { lit: [one], back: true });
    await press(frame);
    await shows('with the second step', { lit: [two], back: true });
    await goTo(frame, 'loop');
    await shows('with the stages', {});
    await card.locator('.stage-card').nth(1).click();
    await shows('with the second stage', { lit: [one], back: true });
    await goTo(frame, 'check');
    await card.locator('.opt').nth(1).click();
    await press(frame); // checks it, as a Think so
    await shows('in the answer', { lit: [one], back: true });
    await press(frame);
    const number = (id) => [id, String([one, two].indexOf(id) + 1)];
    await shows('in a question about its parts, on the first list', { lit: [one], words: says.map(([id, text]) => ([one, two].includes(id) ? number(id) : [id, text])).sort() });
    await goTo(frame, 'cards');
    assert.deepEqual(await drawn(), [], 'the front of a card has no drawing');
    await press(frame);
    await shows('on the back of a card', { lit: [one] });
  });
});

test('the number of a stage whose press lights its part of the drawing is in the ring of an answer to pick, filled while it is lit; where a press lights nothing it is plain; and a number in a drawing is in a square, as on its row', { timeout: 60000 }, async () => {
  const text = 'It goes on from there.';
  const cycle = (id, stages) => ({ type: 'cycle', id, title: 'One after another', loop: true, stages: stages.map((more, i) => ({ name: `Part ${i + 1}`, text, ...more })), sources: [1] });
  const quiz = { type: 'quiz', id: 'ask', title: 'Which is it?', questions: [{ kind: 'choice', q: 'Which comes first?', options: ['Asked', 'Built'], answer: 0, why: [null, 'It is the last.'] }, { kind: 'label', q: 'Put the names back.', diagram: 'way', targets: ['asked', 'built'] }], sources: [1] };
  const blocks = [WAY, cycle('lit', [{ diagram: 'way', highlight: ['asked'] }, {}, { diagram: 'way', highlight: ['built'] }]), cycle('told', [{}, {}, {}]), quiz];
  await lessonIn('quicksort', { place: 'full', blocks }, async ({ tab, frame, card }) => {
    const looks = (sel) =>
      card.locator(sel).evaluateAll((all) =>
        all.map((e) => {
          const style = getComputedStyle(e);
          const [width, height] = ['width', 'height'].map((side) => Math.round(e.getBoundingClientRect()[side]));
          if (e.localName === 'rect') return [width === height && e.rx.baseVal.value < width / 4 ? 'square' : 'other', style.fill === getComputedStyle(e.ownerSVGElement).color];
          const round = parseFloat(style.borderTopLeftRadius) >= width / 2 ? 'ring' : 'square';
          return [style.borderTopWidth === '0px' ? 'plain' : width === height ? round : 'other', style.backgroundColor === style.borderTopColor];
        }),
      );
    const [ring, filled, plain, square] = [['ring', false], ['ring', true], ['plain', false], ['square', false]];
    await goTo(frame, 'lit');
    assert.deepEqual(await looks('.stage-card .n'), [ring, plain, ring]);
    await card.locator('.stage-card').nth(2).click();
    assert.deepEqual(await looks('.stage-card .n'), [ring, plain, filled], 'a stage pressed');
    // In the reader's own colours it is in their highlight, as the main button is.
    await tab.emulateMedia({ forcedColors: 'active' });
    const fills = () => Promise.all([card.locator('.stage-card .n').nth(2), primary(frame)].map((e) => e.evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e).color])));
    await until(fills, ([ring, main]) => isDeepStrictEqual(ring, main), 'the ring of a stage pressed in their highlight');
    await tab.emulateMedia({ forcedColors: 'none' });
    await card.locator('.stage-card').nth(1).click();
    assert.deepEqual([await looks('.stage-card .n'), await card.locator('.shape.lit, .drawing.dim').count()], [[ring, plain, ring], 0], 'one that lights nothing puts the light out');
    await goTo(frame, 'told');
    await card.locator('.stage-card').first().click();
    assert.deepEqual(await looks('.stage-card .n'), [plain, plain, plain], 'with no drawing');
    await goTo(frame, 'ask');
    await card.locator('.opt').first().click();
    assert.deepEqual(await looks('.opt .key'), [filled, ring], 'the answers to pick');
    await press(frame);
    await press(frame);
    assert.deepEqual([await looks('.label-picks .key'), await looks('.doodle .badge')], [[square, square], [square, square]]);
  });
});

test('a deck lays a drawing that its cards share out once, however many cards there are, and not again as one is turned', { timeout: 60000 }, async () => {
  const [drawing] = DRAWINGS.filter((d) => d.id === 'cell-three');
  const measured = {};
  for (const many of [1, 20]) {
    const cards = Array.from({ length: many }, (_, i) => ({ front: `Part ${i + 1}?`, back: 'This one.', diagram: drawing.id, highlight: [drawing.labels[i % drawing.labels.length].on] }));
    await lessonIn('quicksort', { blocks: [drawing, { type: 'flashcards', id: 'deck', title: 'Its parts', cards, sources: [1] }] }, async ({ frame, card, settled }) => {
      // Each time it is laid out its words are measured.
      await frame.evaluate(() => {
        const measure = CanvasRenderingContext2D.prototype.measureText;
        globalThis.__measured = 0;
        CanvasRenderingContext2D.prototype.measureText = function (words) {
          globalThis.__measured += 1;
          return measure.call(this, words);
        };
      });
      await goTo(frame, 'deck');
      await settled();
      await press(frame); // Show the back
      await until(() => card.locator('svg.doodle:visible .label').count(), (n) => n === drawing.labels.length, 'the drawing on the back');
      await settled();
      measured[many] = await frame.evaluate(() => globalThis.__measured);
    });
  }
  assert.ok(measured[1] > drawing.labels.length, `its words are measured: ${JSON.stringify(measured)}`);
  assert.equal(measured[20], measured[1]);
});

test('what a press changes keeps the button under the finger: the main button does not move from card to card, front or back, nor the pose buttons from pose to pose', { timeout: 60000 }, async () => {
  const place = (part) => part.evaluate((e) => [e.getBoundingClientRect().left, e.getBoundingClientRect().top].map(Math.round));
  await lessonIn('python-basics', { place: 'panel' }, async ({ frame, card, settled }) => {
    await goTo(frame, 'cards');
    await settled();
    const [, top] = await place(primary(frame));
    for (let k = 1; k < 2 * blockOf('python-basics', 'flashcards').cards.length; k++) {
      await press(frame);
      assert.equal((await place(primary(frame)))[1], top, `after ${k} presses`);
    }
  });
  await lessonIn('balisong-y2k', { place: 'panel' }, async ({ frame, card, settled }) => {
    await goTo(frame, 'move');
    await settled();
    const next = button(card, 'Next pose');
    const first = await place(next);
    while (await next.isEnabled()) {
      await next.click();
      assert.deepEqual(await place(next), first);
    }
  });
});

test('filming, and a clip that has loaded, come into view with the main button, the video on its dark ground in both looks', { timeout: 120000 }, async () => {
  for (const [place, theme, height] of [['phone', 'light', 780], ['panel', 'dark', 700]]) {
    await lessonIn('balisong-y2k', { place, full: true, height, theme }, async ({ frame, card }) => {
      await camera(frame);
      await goTo(frame, 'you-vs-pro');
      const inView = (main) =>
        until(
          () => card.evaluate((step) => [step.querySelector('.clip-stage'), step.querySelector('[data-primary]')].map((e) => e.getBoundingClientRect()).every(({ top, bottom }) => top > -1 && bottom < innerHeight + 1)),
          Boolean,
          `the clip and ${main} in view in the ${place}`,
        );
      assert.equal(await label(frame), 'Film my try');
      await press(frame);
      await until(() => label(frame), (words) => words === 'Stop filming', 'filming');
      await inView('Stop filming');
      await press(frame);
      await until(() => label(frame), (words) => words === 'Continue', 'the clip');
      await inView('Continue');
      assert.equal(await card.locator('.clip-stage').evaluate((e) => getComputedStyle(e).backgroundColor), 'rgb(27, 31, 41)');
    });
  }
});

test("in the footage step a refused camera says why under the button pressed, with a clip in too, until another clip comes", { timeout: 60000 }, async () => {
  for (const [place, instead] of [['chat', 'Film your try on your phone, then press Load my clip.'], ['phone', 'Load my clip can film your try. Press it and pick the camera.']]) {
    await lessonIn('balisong-y2k', { place }, async (host) => {
      const { frame, card, settled } = host;
      await camera(frame);
      await goTo(frame, 'you-vs-pro');
      await loadClip(host);
      await settled(); // the clip comes into view, again once the frame has grown
      await frame.evaluate(() => (navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('Permission denied', 'NotAllowedError'); }));
      const [film, why] = [button(card, 'Film my try'), card.locator('.try-note')];
      const before = await film.boundingBox();
      await film.click();
      await until(() => why.isVisible(), Boolean, 'why the camera is not used');
      assert.equal(await why.innerText(), `The camera can’t be used here. ${instead}`);
      await until(() => frame.locator('#announce').textContent(), (aloud) => aloud === `The camera can’t be used here. ${instead}`, 'it to be said aloud too');
      await settled();
      const [after, line] = [await film.boundingBox(), await why.boundingBox()];
      assert.deepEqual(after, before, 'the button stays under the finger');
      assert.ok(line.y >= after.y + after.height && line.y - after.y - after.height < 24, `right under it: ${JSON.stringify([after, line])}`);
      assert.ok(await film.evaluate((b) => b === document.activeElement), 'the keyboard stays on it');
      assert.deepEqual([await label(frame), await card.locator('.clip video').count()], ['Continue', 1], 'the clip is still in');
      await loadClip(host);
      assert.equal(await why.isVisible(), false, 'it has nothing left to say');
    });
  }
});

test('with no clip in yet, a refused camera brings its line into view with Load my clip, which it names and which is the main button then', { timeout: 60000 }, async () => {
  for (const [place, height] of [['chat', 700], ['phone', 620]]) {
    await lessonIn('balisong-y2k', { place }, async ({ tab, frame, card, settled }) => {
      await tab.setViewportSize({ width: PLACES[place].width + 20, height }); // with room for a scrollbar
      await camera(frame);
      await frame.evaluate(() => (navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('Permission denied', 'NotAllowedError'); }));
      await goTo(frame, 'you-vs-pro');
      await settled();
      assert.equal(await label(frame), 'Film my try');
      await card.locator(MAIN).evaluate((b) => b.scrollIntoView({ block: 'end' }));
      await press(frame);
      await until(() => label(frame), (words) => words === 'Load my clip', 'the clip to be loaded instead');
      await settled();
      assert.match(await card.locator('.try-note').innerText(), /Load my clip/);
      assert.deepEqual(await outOfSight({ tab, card }, ['.try-note', MAIN]), [], `${place}: out of sight`);
    });
  }
});

test("in the footage step a file that can't be played leaves a line that says so and no player, on the student's side and the pro's, and a clip after it plays", { timeout: 60000 }, async () => {
  await lessonIn('balisong-y2k', {}, async (host) => {
    const { frame, card } = host;
    await goTo(frame, 'you-vs-pro');
    await card.locator('.pro-compare > summary').click();
    for (const [slot, name, missing] of [[0, 'Load my clip', 'your clip and the pro clip'], [1, 'Load the pro clip', 'the pro clip']]) {
      const box = card.locator('.clip-slot').nth(slot);
      for (const when of ['before any clip', 'in the place of a clip that plays']) {
        await loadBroken(host, name);
        assert.equal(await box.locator('.clip, video').count(), 0, `${name}, ${when}: no player`);
        await until(() => frame.locator('#announce').textContent(), (aloud) => aloud === NOT_PLAYED, 'it to be said aloud too');
        assert.equal(await label(frame), slot ? 'Continue' : 'Load my clip');
        assert.equal(await card.locator('.off-why').innerText(), `Load ${missing} first.`);
        assert.ok(await button(card, 'Track and compare').isDisabled());
        await loadClip(host, name);
        assert.ok(await box.locator('video').isVisible(), `${name}, ${when}: a clip after it`);
      }
    }
    assert.ok(await button(card, 'Track and compare').isEnabled(), 'both clips are in');
  });
});

test('the boxes for the part of a clip to use stand 8px apart where they take a line each, and the words of the tick for a mirrored clip are close under them', { timeout: 60000 }, async () => {
  for (const [place, width, choose, wraps] of [['phone', 320, [], true], ['phone', 360, ['Larger'], true], ['phone', 390, [], false], ['chat', 717, [], false]]) {
    await lessonIn('balisong-y2k', { place, width, choose }, async (host) => {
      const { frame, card, settled } = host;
      await goTo(frame, 'you-vs-pro');
      await loadClip(host);
      await card.locator('.pro-compare > summary').click();
      await loadClip(host, 'Load the pro clip');
      await settled();
      const rows = await card.locator('.range-row').evaluateAll((all) =>
        all.map((row) => {
          const [from, to] = [...row.querySelectorAll('.secs')].map((box) => box.getBoundingClientRect());
          const words = document.createRange();
          const tick = row.querySelector('.tick');
          if (tick) words.selectNodeContents(tick.lastChild);
          return { apart: to.top > from.top ? Math.round(to.top - from.bottom) : 'one line', under: tick && Math.round(words.getBoundingClientRect().top - to.bottom) };
        }),
      );
      assert.deepEqual(rows.map((row) => row.apart), Array(2).fill(wraps ? 8 : 'one line'), `${width}px ${choose}: from the box of From to the box of to`);
      assert.ok(rows[0].under >= 8 && rows[0].under <= 14, `${width}px ${choose}: the tick's words ${rows[0].under}px under the boxes`);
    });
  }
});

test("results in these steps are told without their colour: what differs is underlined, the line with the error is strong, and a verdict starts with its word, which has the result's colour as the rule beside it has, with the reason in the text's", { timeout: 120000 }, async () => {
  await lessonIn('quicksort', {}, async ({ frame, card }) => {
    await goTo(frame, 'run');
    await card.locator('.algo-more summary').click();
    await card.locator('.algo-more .tick').click();
    // The first round guessed right, the second not.
    const [first, second] = run().asks;
    const plain = await card.locator('.algo-note').evaluate((e) => getComputedStyle(e).color);
    const seen = new Set([plain]);
    for (const [round, guess, starts] of [[first, (o) => o.value === first.answer, /^Right\. /], [second, (o) => o.value !== second.answer, /^Not quite\. /]]) {
      while (await card.locator('.algo-ask .actions').isHidden()) await press(frame);
      const rule = () => card.locator('.algo-ask').evaluate((e) => getComputedStyle(e).borderLeftColor);
      assert.equal(seen.has(await rule()), false, 'a question has no result');
      await card.locator('.algo-ask button').nth(round.options.findIndex(guess)).click();
      assert.match(await card.locator('.algo-ask').textContent(), starts);
      const [word, why] = await card.locator('.algo-ask').evaluate((e) => [e.querySelector('b'), e.querySelector('p')].map((part) => getComputedStyle(part).color));
      assert.deepEqual([await rule(), why, seen.has(word)], [word, plain, false], String(starts));
      seen.add(word);
    }
  });
  // Clips that can't be compared are nobody's mistake, so what says so has the text's colour too.
  await lessonIn('balisong-y2k', {}, async (host) => {
    const { tab, frame, card } = host;
    await trackHands(tab);
    await frame.evaluate(() => (globalThis.__tracker = 'down'));
    await goTo(frame, 'you-vs-pro');
    await card.locator('.pro-compare > summary').click();
    for (const name of ['Load my clip', 'Load the pro clip']) await loadClip(host, name);
    await button(card, 'Track and compare').click();
    await until(() => card.locator('.report').innerText(), (words) => words.startsWith('The clips could not be tracked.'), 'why there is no comparison', 40000);
    const colours = await card.evaluate((step) => ['.report p', '.cell'].map((part) => getComputedStyle(step.querySelector(part)).color));
    assert.equal(colours[0], colours[1]);
  });
  await lessonIn('python-basics', { python: 'runs' }, async ({ frame, card }) => {
    const looks = (part) => card.locator(part).evaluateAll((all) => all.map((e) => [e.textContent, getComputedStyle(e).textDecorationLine, getComputedStyle(e).fontWeight]));
    await goTo(frame, 'predict-list');
    await card.locator('.code-guess').fill('3 pear');
    await press(frame);
    await until(() => looks('.diff mark'), (marks) => marks.length === 2, 'what differs', 40000);
    assert.deepEqual(await looks('.diff mark'), [['3', 'underline', '600'], ['4', 'underline', '600']]);
    assert.deepEqual(await card.locator('.diff .lab').allTextContents(), ['You', 'Python']);
    await goTo(frame, 'squares');
    await card.locator('.code-edit').fill('for n in range(1, 6):\n    print(m * n)');
    await press(frame);
    await until(() => looks('.ln.err'), (lines) => lines.length === 1, 'the line with the error');
    assert.deepEqual((await looks('.ln.err')).map(([line, , weight]) => [line, weight]), [['2', '600']]);
    assert.match(await card.locator('.err-card').innerText(), /line 2/i);
  });
});

// Which of these rows have a line in their margin, as drawn: whether the first of a row's pixels is not like the one past
// where its rule ends.
const ruled = async (tab, rows) =>
  Promise.all(
    (await Promise.all((await rows.all()).map((row) => row.screenshot()))).map((png) =>
      tab.evaluate(async (b64) => {
        const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
        const g = new OffscreenCanvas(img.width, img.height).getContext('2d');
        g.drawImage(img, 0, 0);
        const at = (x) => g.getImageData(x * devicePixelRatio, Math.floor(img.height / 2), 1, 1).data.join();
        return at(1) !== at(4);
      }, png.toString('base64')),
    ),
  );
test("in the reader's own colours, as in the page's, only the line, the row or the stage in play has a rule in the margin; the bars keep the colours of their key, and one out of play is an empty box", { timeout: 120000 }, async () => {
  for (const forcedColors of ['none', 'active']) {
    const inPlay = async ({ tab, card }, rows, now) => {
      await tab.mouse.move(0, 0);
      const want = await card.locator(rows).evaluateAll((all, now) => all.map((e) => e.matches(now)), now);
      assert.equal(want.filter(Boolean).length, 1, `one of ${rows} is in play`);
      assert.deepEqual(await ruled(tab, card.locator(rows)), want, `${rows}, forced colours ${forcedColors}`);
    };
    await lessonIn('quicksort', { place: 'full' }, async (host) => {
      await host.tab.emulateMedia({ forcedColors });
      await goTo(host.frame, 'run');
      while (!(await host.card.locator('.bars:has(.pivot):has(.out)').count())) await press(host.frame);
      await inPlay(host, '.pseudo li', '.on');
      for (const [role, filled] of [['pivot', true], ['out', false]]) {
        const [bar, key] = await Promise.all([`.bars .bar.${role}`, `.algo-key .sw.${role}`].map((part) => host.card.locator(part).first().evaluate((e) => getComputedStyle(e).backgroundColor)));
        assert.equal(bar, key, role);
        assert.equal(!/^rgba\(.*, 0\)$/.test(bar), filled, `the bar of the ${role === 'out' ? 'number that is out of play is empty' : 'pivot is filled'}, forced colours ${forcedColors}`);
      }
    });
    await lessonIn('python-basics', { place: 'full' }, async (host) => {
      await host.tab.emulateMedia({ forcedColors });
      await goTo(host.frame, 'predict-list');
      await openLine(host.card);
      await inPlay(host, '.lang-panel:not([hidden]) .ln', '.on');
      await goTo(host.frame, 'loop');
      await host.card.locator('.stage-card').nth(1).click();
      await inPlay(host, '.stages .btn-row', '[aria-pressed="true"]');
    });
    await lessonIn('balisong-y2k', { place: 'full' }, async (host) => {
      await host.tab.emulateMedia({ forcedColors });
      await goTo(host.frame, 'how');
      await inPlay(host, '.step-list .btn-row', '[aria-current="step"]');
    });
  }
});

// ---- The sheets -------------------------------------------------------------------------------------------------------------
// Each kind of work beside a question step: what is in each column, in the chat (717px) and on a phone (390).
const SHEETS = {
  'd-work-run': [['chat', ['a question', 'the run, to start with']], ['chat', ['the run, six moves in', 'the practice of a run, over']], ['phone', ['a question', 'the run, six moves in']]],
  'd-work-code': [['chat', ['a question', 'code to guess from', 'code, a line open']], ['chat', ['a guess, not quite', 'code with an error', 'code to write']], ['phone', ['code, a line open', 'a guess, not quite']], ['phone', ['a question', 'code with an error']]],
  'd-work-skill': [['chat', ['a question', 'the 3D model', 'Try it, short of the target']], ['chat', ['how to do it, its third step', 'footage', 'footage, a clip in']], ['phone', ['the 3D model', 'how to do it, its third step', 'footage']]],
  'd-work-figures': [['chat', ['a question', 'a table', 'a drawing']], ['chat', ['a cycle', 'a flashcard, turned', 'a photo']], ['phone', ['a cycle', 'a drawing with long labels', 'a flashcard, turned']]],
};
test('the sheets of the pictures taken on the way', { skip: !SHOTS, timeout: 120000 }, async () => {
  for (const theme of ['dark', 'light']) {
    for (const [name, columns] of Object.entries(SHEETS)) {
      const shots = columns.map(([place, states]) => states.map((state) => ({ name: `${state}, ${PLACES[place].width}px`, png: pictures.get(`${state}, ${place}, ${theme}`) })));
      await saveSheet(`${name}-${theme}`, shots, columns.map(([place]) => PLACES[place].width));
    }
  }
});
