// Questions with a picture, and help after a miss for an order and for a drawing's parts: a question or problem shows a
// drawing of the lesson or a photo over its words, or beside them, with the names that would give it away left open until
// it is answered; what was right in an order or a drawing stays, and help says one thing more at a time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, openHost, show, now, press, primary, label, checkAs, until, results, claude, picture, snap, saveSheet, goTo, at, steady, SHOTS, shoot } from './harness.js';

useHost();

const CHAT = claude('light', { plain: true });
const FULL = { ...CHAT, displayMode: 'fullscreen', availableDisplayModes: ['inline', 'fullscreen'] }; // the page has the frame's height there
const photo = (w, h) => ({ file: 'Seesaw.jpg', src: `https://upload.wikimedia.org/seesaw-${w}.jpg`, page: 'https://commons.wikimedia.org/wiki/File:Seesaw.jpg', width: w, height: h, author: 'A. Photographer', license: 'CC0', alt: 'Two children on a long board' });

const seesaw = {
  type: 'diagram', id: 'seesaw', step: false, view: [120, 52],
  shapes: [
    { kind: 'rect', id: 'beam', at: [8, 26], size: [104, 4] },
    { kind: 'region', id: 'pivot', points: [[40, 30], [32, 46], [48, 46]] },
    { kind: 'rect', id: 'load', at: [12, 12], size: [16, 14], style: 'shaded' },
    { kind: 'arrow', id: 'push', points: [[104, 6], [104, 25]] },
  ],
  labels: [{ on: 'beam', text: 'beam' }, { on: 'pivot', text: 'fulcrum' }, { on: 'load', text: 'load' }, { on: 'push', text: 'push' }],
};
// As high as wide, nearly: it has room beside the words.
const crane = { ...seesaw, id: 'crane', view: [120, 90], shapes: [...seesaw.shapes, { kind: 'rect', id: 'mast', at: [58, 46], size: [4, 40] }], labels: seesaw.labels.map((l) => ({ ...l, text: `crane ${l.text}` })) };
const PICK = {
  kind: 'choice', q: 'The beam turns on the lit part. What is that part called?', diagram: 'seesaw', highlight: ['pivot'], hide: ['pivot', 'load', 'push'],
  options: ['The load', 'The fulcrum', 'The push'], answer: 1, why: ['The load is the thing to lift.', null, 'The push is what you do at the other end.'],
  because: 'A lever turns round its fulcrum, which itself stays where it is.', reveal: { diagram: 'seesaw', highlight: ['pivot', 'beam'] },
};
const LONG = { ...PICK, options: PICK.options.map((o) => `${o}, the part that does what it does while the plank goes up and the rock with it, as far as anyone can tell`) }; // longer than a phone's view
const ORDER = { kind: 'order', q: 'You lift a rock with a plank. Put the steps in order.', items: ['Find a small stone', 'Set it near the rock', 'Lay the plank over it', 'Push the plank under the rock', 'Press the far end down'], because: 'The stone has to lie before the plank can rest on it.' };
const NAMES = { kind: 'label', q: 'Name the parts of the lever.', diagram: 'seesaw', targets: ['beam', 'pivot', 'load', 'push'], because: 'The load and the push are at the ends; the fulcrum is under the beam.' };
const NUMBER = { kind: 'number', q: 'The load is 1 m from the fulcrum and you push 3 m from it. How many times lighter is your push than the load?', answer: 3, diagram: 'seesaw', highlight: ['push'], solution: ['3 ÷ 1 = 3.'] };
const TEXT = { kind: 'text', q: 'How many turns does the same lever take to lift 4 loads, one after another?', accept: ['4'], solution: ['One each: 4.'] };
const CHOICE = { kind: 'choice', q: 'You move the fulcrum nearer to the load. Your push gets…', options: ['lighter', 'harder'], answer: 0, why: [null, 'Your end got longer.'], solution: ['Your end of the beam is longer now.', 'A longer end needs a lighter push.'] };

// texts: what the drawings say to notice in them, by id. steps: the drawings are steps of their own.
const lessonOf = ({ questions = [PICK], problems = [NUMBER], texts = {}, steps } = {}) => ({
  topic: 'Levers', goal: 'Lift a rock with a plank.', keyPoints: undefined, image: undefined, pace: 'steps',
  blocks: [
    { type: 'note', id: 'idea', title: 'A plank that lifts', text: 'A long plank over a small stone lifts what you cannot.', sources: [1] },
    { ...seesaw, text: texts.seesaw, ...(steps ? { step: undefined, title: 'The parts of a lever' } : {}) },
    { type: 'quiz', id: 'check', title: 'What turns on what', questions, sources: [1] },
    { type: 'practice', id: 'sums', title: 'How hard to push', problems, sources: [1] },
    { ...crane, text: texts.crane },
  ],
});
// A lesson open in the chat, or full screen, at the step named.
async function open(given, { width = 717, height = null, context = CHAT, step = 'check', media = {}, touch = false, can = {} } = {}) {
  const host = await openHost(can, { ...context, ...(height ? { containerDimensions: { width, height } } : {}), ...(touch ? { deviceCapabilities: { touch: true } } : {}) }, { width, height, touch });
  await host.tab.route(/upload\.wikimedia\.org/, (r) => (r.request().url().includes('gone') ? r.abort() : r.fulfill({ contentType: 'image/svg+xml', body: picture(800, 600) })));
  const { args, result } = results.quicksort;
  const lesson = lessonOf(given);
  await host.bridge.sendToolInput({ arguments: { ...args, lesson } });
  await host.bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, lesson, media } });
  await until(() => host.frame.evaluate(() => document.documentElement.dataset.ready), Boolean, 'the lesson to open');
  if (step) await press(host.frame); // Start
  if (step) await goTo(host.frame, step);
  await steady(host.frame);
  return { ...host, card: now(host.frame) };
}
const names = (card) => card.locator('.look .label').evaluateAll((all) => Object.fromEntries(all.map((g) => [g.dataset.label, [...g.querySelectorAll('tspan')].map((line) => line.textContent).join(' ')])));
const beside = (card, name) => card.locator('.acts .sec').getByRole('button', { name, exact: true });
const comments = (card) => card.locator('.band .comment').evaluateAll((all) => all.map((c) => c.innerText.replace(/\s+/g, ' ').trim()));
const items = (card) => card.locator('.order-list > li').evaluateAll((all) => all.map((li) => ({ text: li.querySelector('.item').textContent.replace(/^\d+\. |, [a-z ]+$/g, ''), mark: li.className, moves: li.querySelectorAll('.moves > :enabled').length })));

test('a question shows its drawing: a name that gives it away is a question mark until the answer, and then nothing has moved', async () => {
  const { tab, frame, card } = await open();
  const places = () => card.locator('.look .shape').evaluateAll((all) => all.map((g) => JSON.stringify(g.getBoundingClientRect())));
  assert.deepEqual(await names(card), { beam: 'beam', pivot: '?', load: '?', push: '?' });
  assert.deepEqual(await card.locator('.look .shape.lit').evaluateAll((all) => all.map((g) => g.dataset.shape)), ['pivot']);
  const said = () => card.locator('.look svg').getAttribute('aria-label');
  assert.equal(await said(), 'Diagram. The labelled parts are beam. 3 parts are marked with a question mark');
  const before = await places();
  if (SHOTS) await shoot(tab, frame, 'question-picture');
  await card.locator('.opt').nth(0).click();
  await press(frame);
  assert.equal((await names(card)).pivot, '?', 'a first miss does not tell');
  await press(frame);
  await card.locator('.opt').nth(1).click();
  await press(frame);
  assert.deepEqual(await names(card), { beam: 'beam', pivot: 'fulcrum', load: 'load', push: 'push' });
  assert.equal(await said(), 'Diagram. The labelled parts are beam, fulcrum, load, push');
  await steady(frame); // the chat has given it the height it asked for
  assert.deepEqual(await places(), before);
  // What it reveals in the same drawing is lit there, not drawn a second time.
  assert.deepEqual((await card.locator('.look .shape.lit').evaluateAll((all) => all.map((g) => g.dataset.shape))).sort(), ['beam', 'pivot']);
  assert.equal(await card.locator('.doodle').count(), 1);
});

test('the names come with an answer that was not sure, and with Show answer, but not with a skip', async () => {
  const { frame, card } = await open({ questions: [PICK, { ...PICK, q: 'And here?' }] });
  await card.locator('.opt').nth(1).click();
  await card.getByRole('radio', { name: 'Not sure' }).click();
  await press(frame);
  assert.equal((await names(card)).pivot, 'fulcrum');
  await beside(card, 'Skip').click();
  await press(frame);
  assert.equal((await names(card)).pivot, '?');
  await card.locator('.opt').nth(2).click();
  await press(frame);
  await beside(card, 'Show answer').click();
  assert.equal((await names(card)).pivot, 'fulcrum');
});

test('a drawing that is no step of its own is in no list of steps, and a question finds it wherever it stands', async () => {
  const { frame, card } = await open({ questions: [{ ...PICK, diagram: 'crane', reveal: { diagram: 'seesaw' } }] }, { step: null });
  assert.match(await card.innerText(), /3 steps/);
  assert.equal(await frame.locator('#map-list [data-step]:not([data-step="goal"], [data-step="recap"])').count(), 3);
  await press(frame);
  await goTo(frame, 'check');
  assert.deepEqual(await names(card), { beam: 'crane beam', pivot: '?', load: '?', push: '?' });
  await card.locator('.opt').nth(1).click();
  await press(frame);
  assert.equal(await card.locator('.comment .doodle').count(), 1, 'another drawing comes in the comment, as ever');
});

test('what a drawing says to notice in it stands under it at a question, or comes with the answer where it says that; only the drawing stays in view', async () => {
  const texts = { seesaw: 'The beam lies loose on the stone.', crane: 'Here the fulcrum stands on a mast.' };
  const said = (card) => card.locator('.drawing + .caption').allInnerTexts();
  const { tab, frame, card, setContext } = await open({ texts, questions: [LONG, { ...PICK, diagram: 'crane', reveal: { diagram: 'seesaw' } }, { ...NAMES, diagram: 'crane' }] }, { width: 390, height: 640, context: FULL, touch: true });
  assert.deepEqual(await said(card), [texts.seesaw], 'from the start');
  await tab.setViewportSize({ width: 800, height: 640 }); // full screen, the frame has the whole tab
  setContext({ displayMode: 'fullscreen' });
  await until(() => frame.evaluate(() => innerHeight), (h) => h === 640, 'the frame to take its height');
  await frame.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await steady(frame);
  const [head, look, text] = await Promise.all([frame.locator('#head'), card.locator('.look'), card.locator('.look + .caption')].map((part) => part.boundingBox()));
  assert.ok(look.y >= head.y + head.height - 1, 'the drawing stays');
  assert.ok(text.y < look.y + look.height, 'its text goes by under it');
  await card.locator('.opt').nth(1).click();
  await press(frame);
  assert.deepEqual(await said(card), [texts.seesaw], 'once, also with the answer');
  await press(frame);
  assert.deepEqual(await said(card), [], 'this one names the part that is asked for');
  await card.locator('.opt').nth(1).click();
  await press(frame);
  assert.deepEqual(await said(card), [texts.crane, texts.seesaw], 'with the answer, and under the drawing that this shows');
  await press(frame);
  assert.deepEqual(await said(card), [], 'half of one of the names to put back, “crane fulcrum”');
  await beside(card, 'Skip').click();
  assert.deepEqual(await said(card), [texts.seesaw], 'and at the problem to practise that comes next');
  // A drawing that is a step of its own has said it there.
  const other = await open({ texts, steps: true });
  assert.deepEqual(await said(other.card), []);
});

test('a drawing at a question is drawn a pixel for a pixel, so that its names are the page’s small text, full screen on a phone too', async () => {
  for (const [width, context, height] of [[390, FULL, 800], [390, CHAT, null], [620, FULL, 800], [1280, FULL, 800]]) {
    const { tab, card } = await open({}, { width, context, height, touch: width < 600 });
    const scale = await card.locator('.look svg').evaluate((svg) => Math.round(svg.getScreenCTM().a * 100) / 100);
    assert.equal(scale, 1, `${width}, ${context.displayMode}`);
    await tab.close();
  }
});

test('the picture is over the words in a phone and the chat, and beside them full screen, but for a wide drawing', async () => {
  for (const [width, context, over] of [[390, CHAT, true], [620, FULL, true], [717, CHAT, true], [1280, FULL, false]]) {
    const shots = [];
    const questions = [PICK, ORDER, NAMES, { ...PICK, diagram: 'crane' }, { ...NAMES, diagram: 'crane' }];
    const { tab, frame, card } = await open({ questions }, { width, context, height: context === FULL ? 800 : null });
    for (const kind of ['choice', 'order', 'label', 'choice, high', 'label, high']) {
      if (kind !== 'order') {
        const [look, words] = await Promise.all(['.look', '.with-look > :last-child'].map((part) => card.locator(part).boundingBox()));
        if (over || !kind.endsWith('high')) assert.ok(look.y + look.height <= words.y && look.height <= 260, `${width}: over them, ${JSON.stringify(look)}`);
        else assert.ok(look.x + look.width <= words.x && Math.abs(look.y - words.y) < 1, `${width}: beside them`);
      }
      if (SHOTS) shots.push({ name: `${kind}, ${width}`, png: await snap(tab, frame) });
      if (kind !== 'label, high') await beside(card, 'Skip').click();
    }
    if (SHOTS) await saveSheet(`question-widths-${width}`, [shots], width);
    await tab.close();
  }
});

test('where the page scrolls in its frame, the picture stays in view down to the last answer', async () => {
  const { tab, frame, card, setContext } = await open({ questions: [LONG] }, { width: 390, height: 640, context: FULL, touch: true });
  await tab.setViewportSize({ width: 800, height: 640 }); // full screen, the frame has the whole tab
  setContext({ displayMode: 'fullscreen' });
  await until(() => frame.evaluate(() => innerHeight), (h) => h === 640, 'the frame to take its height');
  const ground = () => card.locator('.look').evaluate((e) => getComputedStyle(e).backgroundColor);
  assert.equal(await ground(), 'rgba(0, 0, 0, 0)', 'nothing is under it yet');
  const last = card.locator('.opt').last();
  await last.scrollIntoViewIfNeeded();
  await steady(frame);
  if (SHOTS) await tab.locator('#f').screenshot({ path: `${SHOTS}/question-stays.png` });
  const seen = await frame.evaluate(() => {
    const [look, head] = ['.step[data-state="now"] .look', '#head'].map((s) => document.querySelector(s).getBoundingClientRect());
    return { scrolled: scrollY, top: look.top - head.bottom, bottom: look.bottom, high: innerHeight };
  });
  assert.ok(seen.scrolled > 0, 'the step is longer than the view');
  assert.ok(seen.top >= -1 && seen.bottom < seen.high, JSON.stringify(seen));
  assert.equal(await ground(), 'rgb(255, 255, 255)', 'the answers go by under it');
  // An answer the keyboard goes to comes to rest under it.
  await last.locator('input').focus();
  await last.locator('input').press('ArrowDown');
  await steady(frame);
  const [row, look] = await Promise.all([card.locator('.opt').first(), card.locator('.look')].map((part) => part.boundingBox()));
  assert.ok(row.y >= look.y + look.height - 1, `${row.y} under ${look.y + look.height}`);
});

test('a photo stands with its question and with its new case, with its credit; one that does not come is told in words', async () => {
  const image = { search: 'seesaw', alt: 'Two children on a long board' };
  const { diagram: _d, highlight: _l, hide: _h, reveal: _r, kind, ...bare } = PICK;
  const asked = { ...bare, kind, image, again: { ...bare, q: 'Another board. What does it turn on?', image, options: ['Its load', 'Its fulcrum'], answer: 1, why: ['No.', null] } };
  const media = { 'check:0': photo(800, 600), 'check:0:again': { ...photo(801, 600) }, 'check:1': { ...photo(800, 600), src: 'https://upload.wikimedia.org/gone.jpg' } };
  const { tab, frame, card } = await open({ questions: [asked, { ...asked, again: undefined }, { ...asked, again: undefined }] }, { media });
  const shot = card.locator('.look img');
  await until(() => shot.evaluate((img) => img.complete && img.naturalWidth > 0), Boolean, 'the photo');
  assert.ok((await shot.boundingBox()).height <= 200);
  assert.match(await card.locator('.look').innerText(), /^Photo by A\. Photographer, CC0, Wikimedia Commons$/);
  if (SHOTS) await shoot(tab, frame, 'question-photo');
  await beside(card, 'Skip').click();
  for (const why of ['it did not load', 'the server found none']) {
    await until(() => card.locator('.look').innerText(), (t) => t === 'The photo didn’t come. This is what it shows. Two children on a long board', why);
    await beside(card, 'Skip').click();
  }
  await goTo(frame, 'sums');
  await beside(card, 'Skip').click();
  await until(() => card.innerText(), (t) => /Review 1 of/.test(t), 'the review');
  assert.match(await card.locator('.look img').getAttribute('src'), /seesaw-801/);
  assert.match(await card.innerText(), /Another board/);
});

test('things to put in order come mixed, at first and in the review: never with two of them where they belong', async () => {
  const kinds = [['interval', ['90%, n = 400', '95%, n = 400', '99%, n = 100', '95%, n = 25']], ['planet', ['Mercury', 'Venus', 'Earth', 'Mars']], ['rate', ['Methyl', 'Primary', 'Branched', 'Secondary']], ['age', ['Stone', 'Copper', 'Bronze', 'Iron']]];
  const { frame, card } = await open({ questions: kinds.map(([what, list]) => ({ kind: 'order', q: `Put each ${what} in its place, the first one at the top.`, items: list, because: 'So it goes.' })) });
  const placed = async (list) => (await items(card)).filter((i, k) => i.text === list[k]).length;
  const found = [];
  for (const [, list] of kinds) {
    found.push(await placed(list));
    await beside(card, 'Skip').click();
  }
  await goTo(frame, 'sums');
  await beside(card, 'Skip').click();
  for (const [k, [what, list]] of kinds.entries()) {
    await until(() => card.innerText(), (t) => t.includes(`Review ${k + 1} of`) && t.includes(what), 'the review');
    found.push(await placed(list));
    await beside(card, 'Skip').click();
  }
  assert.ok(found.length === 8 && Math.max(...found) <= 1, `${found}`);
});

test('an order: what is right stays and the rest moves past it; help fills in one place, and only Show answer tells the rest', async () => {
  const { frame, card } = await open({ questions: [ORDER] });
  const right = ORDER.items;
  const to = async (want) => {
    for (const [k, item] of want.entries()) {
      for (let from = (await items(card)).findIndex((i) => i.text === item); from > k; from = (await items(card)).findIndex((i) => i.text === item)) await card.locator('.order-list > li').nth(from).getByRole('button', { name: /up$/ }).click();
    }
  };
  // Places 1 and 3 right.
  const first = [right[0], right[3], right[2], right[4], right[1]];
  await to(first);
  await press(frame);
  assert.deepEqual((await items(card)).map((i) => i.mark), ['right', 'wrong', 'right', 'wrong', 'wrong']);
  assert.deepEqual(await comments(card), ['Not quite 2 of 5 in the right place. They stay there. This question comes back at the end.']);
  await press(frame); // Try again
  assert.deepEqual(await items(card), first.map((text, k) => ({ text, mark: k === 0 || k === 2 ? 'right' : '', moves: k === 0 || k === 2 ? 0 : k === 3 ? 2 : 1 })));
  // Place 4 up goes past place 3, which stays.
  await card.locator('.order-list > li').nth(3).getByRole('button', { name: /up$/ }).click();
  assert.deepEqual((await items(card)).map((i) => i.text), [right[0], right[4], right[2], right[3], right[1]]);
  await press(frame);
  assert.equal(await label(frame), 'Try again', 'a second miss is not the end');
  assert.deepEqual(await comments(card), ['Not quite 3 of 5 in the right place. They stay there.']);
  // With two left, one filled in would be the answer: there is no hint to ask for.
  assert.equal(await beside(card, 'Need a hint?').count(), 0);
  await beside(card, 'Show answer').click();
  assert.match((await comments(card)).at(-1), /^The answer Find a small stone → .* Why\? The stone has to lie/);
});

test('an order: the hint puts the first missed place right, and the next try starts with it', async () => {
  const { tab, frame, card } = await open({ questions: [ORDER] });
  await card.locator('.order-list > li').nth(0).getByRole('button', { name: /down$/ }).click();
  await press(frame);
  const missed = await items(card);
  const k0 = missed.findIndex((i) => i.mark === 'wrong');
  await beside(card, 'Need a hint?').click();
  const helped = await items(card);
  assert.equal(helped[k0].text, ORDER.items[k0]);
  assert.deepEqual(helped.map((i) => i.mark), missed.map((i, k) => (k === k0 || i.mark === 'right' ? 'right' : '')), 'one more place is right, and no other is told');
  assert.deepEqual(await comments(card), [`Hint “${ORDER.items[k0]}” goes in place ${k0 + 1}. It is there now.`]);
  assert.equal(await label(frame), 'Check');
  assert.equal(await beside(card, 'Show answer').count(), 1);
  assert.equal(await card.locator('.order-list button:focus').count(), 1, 'the keyboard is on the items');
  if (SHOTS) await shoot(tab, frame, 'order-hint');
});

test('a drawing’s parts: the hint names the first one missed, the right ones stay, and the reason comes with a right answer', async () => {
  const { tab, frame, card } = await open({ questions: [NAMES] });
  const picks = card.locator('.label-picks select');
  for (const [k, text] of ['beam', 'load', 'fulcrum', 'load'].entries()) await picks.nth(k).selectOption(text);
  await press(frame);
  assert.deepEqual(await card.locator('.label-picks > *').evaluateAll((all) => all.map((r) => r.className)), ['right', 'wrong', 'wrong', 'wrong']);
  await beside(card, 'Need a hint?').click();
  const rows = () => card.locator('.label-picks > *').evaluateAll((all) => all.map((r) => `${r.className} ${r.querySelector('select').value} ${r.querySelector('select').disabled}`));
  assert.deepEqual(await rows(), ['right beam true', 'given fulcrum true', '  false', '  false']);
  assert.deepEqual(await comments(card), ['Hint Number 2 is “fulcrum”. It is filled in now.']);
  if (SHOTS) await shoot(tab, frame, 'label-hint');
  await picks.nth(2).selectOption('push');
  await picks.nth(3).selectOption('push');
  await press(frame);
  assert.equal(await label(frame), 'Try again');
  assert.match((await comments(card))[0], /^Not quite 2 of 3 right\. The wrong one is marked\./, 'the one filled in is not the student’s');
  await press(frame);
  assert.deepEqual(await rows(), ['right beam true', 'given fulcrum true', '  false', 'right push true']);
  assert.deepEqual(await picks.nth(2).locator('option').allTextContents(), ['Choose…', 'load'], 'a name in place is in no other list');
  await picks.nth(2).selectOption('load');
  await press(frame);
  assert.match((await comments(card))[0], /^Correct Why\? The load and the push are at the ends/);
});

test('a drawing’s parts: with two names left there is no hint, as one of them would tell the other', async () => {
  const { frame, card } = await open({ questions: [NAMES] });
  const picks = card.locator('.label-picks select');
  for (const [k, text] of ['beam', 'fulcrum', 'push', 'load'].entries()) await picks.nth(k).selectOption(text);
  await press(frame);
  assert.equal(await beside(card, 'Need a hint?').count(), 0);
  assert.equal(await beside(card, 'Show answer').count(), 1);
});

// The names of a question's drawing come with its answer in the layout it has itself, whatever another drawing of the same
// diagram was laid out for since.
const { reveal: _reveal, ...LIT } = PICK;
const drawn = (card) => card.locator('.look').evaluate((e) => {
  const { width, height } = e.querySelector('svg').getBoundingClientRect();
  return { width, height, view: e.querySelector('svg').getAttribute('viewBox') };
});
test('the names come back though another question numbers the same drawing', async () => {
  const { args, result } = results.quicksort;
  const lesson = lessonOf({ questions: [LIT] });
  lesson.blocks.push({ type: 'quiz', id: 'parts', title: 'Name the parts', questions: [NAMES], sources: [1] });
  lesson.pace = 'page';
  const host = await openHost({}, FULL, { width: 620, height: 800 });
  await host.bridge.sendToolInput({ arguments: { ...args, lesson } });
  await host.bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, lesson, media: {} } });
  await until(() => host.frame.evaluate(() => document.documentElement.dataset.ready), Boolean, 'the lesson to open');
  const card = host.frame.locator('#step-check');
  await until(() => host.frame.locator('#step-parts .look .label').count(), (n) => n === 4, 'the drawing to label');
  const before = await drawn(card);
  await card.locator('.opt').nth(1).click();
  await card.locator('[data-primary]').click();
  assert.deepEqual(await names(card), { beam: 'beam', pivot: 'fulcrum', load: 'load', push: 'push' });
  assert.deepEqual(await drawn(card), before);
});

test('a look at the step that shows the same drawing larger leaves the question’s own as it was, answered too', async () => {
  const { args, result } = results.quicksort;
  const lesson = lessonOf({ questions: [LIT] });
  const { step: _step, ...own } = seesaw;
  lesson.blocks[1] = { ...own, title: 'A plank on a stone' };
  const { frame, bridge } = await openHost({}, CHAT, { width: 717 });
  await bridge.sendToolInput({ arguments: { ...args, lesson } });
  await bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, lesson, media: {} } });
  await until(() => frame.evaluate(() => document.documentElement.dataset.ready), Boolean, 'the lesson to open');
  const card = now(frame);
  await frame.getByRole('button', { name: /Test me first/ }).click();
  await steady(frame);
  assert.equal(await at(frame), 'step-check');
  const before = await drawn(card);
  await frame.locator('body').press('Alt+ArrowLeft'); // a look at the drawing's own step
  await steady(frame);
  assert.equal(await at(frame), 'step-seesaw');
  assert.notEqual(await card.locator('.doodle').getAttribute('viewBox'), before.view, 'the step has it larger');
  await goTo(frame, 'check');
  await steady(frame);
  await card.locator('.opt').nth(1).click();
  await press(frame);
  assert.equal((await names(card)).pivot, 'fulcrum');
  assert.deepEqual(await drawn(card), before);
});

test('a hint leaves the student’s own answer in what Claude is told', async () => {
  const { frame, card, seen } = await open({ problems: [{ ...NUMBER, hint: 'Compare the two ends.' }] }, { step: 'sums', can: { updateModelContext: { text: {} } } });
  await card.locator('.answer').fill('7');
  await press(frame);
  await beside(card, 'Need a hint?').click();
  const last = await until(() => seen.context.at(-1), (t) => /"hint":true/.test(t ?? ''), 'the hint to be told');
  const { now: said } = JSON.parse(last.slice(last.indexOf('{')));
  assert.deepEqual([said.problem, said.answered, said.right, said.hint], [1, '7', false, true]);
});

test('the lesson’s own hint comes first, and fills nothing in', async () => {
  const { frame, card } = await open({ questions: [{ ...ORDER, hint: 'What does the plank rest on?' }] });
  await card.locator('.order-list .moves > :enabled').first().click();
  await press(frame);
  const before = await items(card);
  await beside(card, 'Need a hint?').click();
  assert.deepEqual((await comments(card)).slice(1), ['Hint What does the plank rest on?']);
  assert.deepEqual(await items(card), before);
  assert.equal(await label(frame), 'Try again');
  // And they can go on from there.
  assert.equal(await primary(frame).getAttribute('aria-disabled'), null);
  await press(frame);
  assert.equal(await label(frame), 'Check');
  await card.locator('.order-list .moves > :enabled').first().click();
  await press(frame);
  assert.match((await comments(card))[0], /^(Not quite|Correct)/);
});

test('an order’s answer, shown after help, has the misplaced ones marked', async () => {
  const { frame, card } = await open({ questions: [ORDER] });
  await card.locator('.order-list .moves > :enabled').first().click();
  await press(frame);
  await beside(card, 'Need a hint?').click();
  await beside(card, 'Show answer').click();
  const rows = await items(card);
  assert.ok(rows.some((r) => r.mark === 'wrong'));
  assert.deepEqual(rows.map((r) => r.mark), rows.map((r, k) => (r.text === ORDER.items[k] ? 'right' : 'wrong')));
});

test('the review asks an order and a drawing’s parts on their new case, and shows a question’s drawing again', async () => {
  const questions = [
    { ...PICK },
    { ...ORDER, again: { q: 'Now a jar lid with a spoon.', items: ['Take a spoon', 'Slide it under the rim', 'Press the handle down'] } },
    { ...NAMES, again: { q: 'And on a crane?', diagram: 'crane', targets: ['load', 'push'] } },
  ];
  const { frame, card } = await open({ questions });
  for (let k = 0; k < 3; k++) await beside(card, 'Skip').click();
  await goTo(frame, 'sums');
  await beside(card, 'Skip').click();
  await until(() => card.innerText(), (t) => /Review 1 of 4/.test(t), 'the review');
  assert.equal((await names(card)).pivot, '?', 'its drawing, with the name open again');
  await beside(card, 'Skip').click();
  assert.match(await card.innerText(), /You skipped “[^”]+” \(question 2\)\. Try it on a new case\.[\s\S]*Now a jar lid with a spoon\./);
  assert.equal(await card.locator('.order-list > li').count(), 3);
  await beside(card, 'Skip').click();
  assert.match(await card.innerText(), /And on a crane\?/);
  assert.deepEqual(await names(card), { beam: 'crane beam', pivot: 'crane fulcrum', load: '1', push: '2' });
});

// The tools tell the model both of these (lesson/schema.js): what a new case needs, and how near a number must come.
test('a new case takes nothing over from the first, and a number is a listed mistake as near to it as tolerance says', async () => {
  const again = { q: 'A crane lifts a crate. What is the crate?', options: ['The load', 'The push'], answer: 0, why: [null, 'The push is what the crane does.'] };
  const { frame, card } = await open({ questions: [{ ...PICK, hint: 'It stays where it is.', again }] });
  await beside(card, 'Skip').click();
  await beside(card, 'Skip').click();
  await until(() => card.innerText(), (t) => /Review 1 of 2/.test(t), 'the review');
  assert.match(await card.innerText(), /A crane lifts a crate/);
  assert.equal(await card.locator('.look, .doodle').count(), 0, 'no drawing beside the new case');
  await card.locator('.opt', { hasText: 'The push' }).click();
  await checkAs(frame, 'Think so');
  await until(() => comments(card), (all) => all.length > 0, 'what the page says of it');
  assert.equal(await card.locator('.look, .doodle').count(), 0, 'nor after the answer');
  assert.doesNotMatch(await card.innerText(), /It stays where it is|turns round its fulcrum/, 'nor the first one’s hint or reason');

  const problem = { ...NUMBER, tolerance: 0.5, wrong: [{ answer: 6, why: 'You doubled it.' }] };
  for (const [typed, listed] of [['6.5', true], ['6.6', false]]) {
    const { tab, frame, card } = await open({ problems: [problem] }, { step: 'sums' });
    await card.locator('.answer').fill(typed);
    await press(frame);
    const [said] = await until(() => comments(card), (all) => all.length > 0, 'what the page says of it');
    assert.match(said, /^Not quite/);
    assert.equal(said.includes('You doubled it.'), listed, typed);
    await tab.close();
  }
});

test('practice: a count with its noun is the count, a picked answer says why, and the problems before are there to look up', async () => {
  const { tab, frame, card } = await open({ problems: [NUMBER, TEXT, CHOICE] }, { step: 'sums' });
  assert.equal(await card.locator('.look .doodle').count(), 1);
  assert.equal(await card.locator('.earlier').count(), 0, 'nothing is before the first');
  await card.locator('.answer').fill('3 times');
  await press(frame);
  await press(frame);
  const back = card.locator('.earlier');
  assert.equal(await back.locator('summary').innerText(), 'Look back at problem 1');
  await back.locator('summary').click();
  assert.match(await back.innerText(), /The load is 1 m from the fulcrum[\s\S]*The answer is 3\./);
  await until(() => back.locator('.doodle .label').count(), (n) => n === 4, 'its drawing, where its numbers may stand');
  if (SHOTS) await shoot(tab, frame, 'practice-look-back-open');
  await card.locator('.answer').fill('4 loads');
  await press(frame);
  assert.match((await comments(card))[0], /^Not quite/, '“4 loads” is a number the question gives');
  await card.locator('.answer').fill('4 turns');
  await press(frame);
  assert.match((await comments(card))[0], /^Correct/);
  await press(frame);
  await card.locator('.opt').nth(0).click();
  await press(frame);
  assert.match((await comments(card))[0], /A longer end needs a lighter push\./);
  if (SHOTS) await shoot(tab, frame, 'practice-look-back');
});
