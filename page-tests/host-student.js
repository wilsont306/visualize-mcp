// What a student meets on the way through: a double press on the main button, the hint once a question is settled, the way
// back after a test, the foot over what scrolls, and a dark model's round parts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, openHost, show, now, press, primary, label, at, steady, claude, goTo, until, blockOf } from './harness.js';

useHost(['quicksort', 'balisong-y2k', 'python-basics']);

const CHAT = claude('light', { plain: true });
const FULL = { ...CHAT, displayMode: 'fullscreen', availableDisplayModes: ['inline', 'fullscreen'] };
const note = (n) => ({ type: 'note', id: `n${n}`, title: `Note ${n}`, text: 'A short note.', sources: [1] });
const pick = (id) => ({ type: 'quiz', id, title: `Which one, ${id}`, sources: [1], questions: [{ kind: 'choice', q: 'Which one is it?', options: ['This', 'That', 'Those', 'None'], answer: 0, why: [null, 'No.', 'No.', 'No.'], because: 'It is this one.' }] });
const words = (hint) => ({ type: 'practice', id: 'sums', title: 'Sums', sources: [1], problems: [{ kind: 'number', q: 'What is 3 + 4?', answer: 7, ...(hint ? { hint } : {}), solution: ['3 + 4 = 7.'] }] });
const beside = (frame, name) => now(frame).locator('.acts .sec').getByRole('button', { name });
const comments = (frame) => now(frame).locator('.comment:visible .band-h').allTextContents();
async function open(blocks, { context = CHAT, ...rest } = {}) {
  const host = await openHost({}, context, { width: 717, ...rest });
  await show(host, { lesson: { blocks, keyPoints: undefined, image: undefined, pace: 'steps' } });
  return host;
}

test('a double press on the main button goes one step on, and a third is a new press', async () => {
  const { tab, frame } = await open([note(1), note(2), note(3), note(4)]);
  const twice = async () => {
    await frame.evaluate(() => scrollTo(0, 0));
    const { x, y, width, height } = await primary(frame).boundingBox();
    await tab.mouse.dblclick(x + width / 2, y + height / 2);
    await steady(frame);
  };
  await twice();
  assert.equal(await at(frame), 'step-n1', 'Start, pressed twice');
  await new Promise((done) => setTimeout(done, 450));
  await twice();
  assert.equal(await at(frame), 'step-n2');
  await press(frame);
  await press(frame);
  assert.equal(await at(frame), 'step-n4', 'two presses one after the other are two');
});

test('a second press on Check does not take the reason away', async () => {
  const { frame } = await open([pick('one'), note(1)]);
  await press(frame);
  await now(frame).locator('.opt').nth(1).click();
  await primary(frame).evaluate((go) => { go.click(); go.click(); });
  assert.deepEqual([await label(frame), await comments(frame)], ['Try again', ['Not quite']]);
});

test('the hint stays to be had until it was read, and goes once the answer is there', async () => {
  const { frame } = await open([words('Count on from 3.'), note(1)]);
  await press(frame);
  const answer = async (text) => {
    await now(frame).locator('.answer').fill(text);
    await press(frame);
  };
  await answer('5');
  await answer('6');
  assert.equal(await beside(frame, 'Need a hint?').count(), 1, 'after a second miss too');
  assert.equal(await beside(frame, 'Show solution').count(), 0);
  await beside(frame, 'Need a hint?').click();
  assert.deepEqual(await comments(frame), ['Not quite', 'Hint']);
  await beside(frame, 'Show solution').click();
  assert.deepEqual(await comments(frame), ['Not quite', 'Worked solution'], 'and not three of them');
});

test('after a test with a skip the recap goes to the first step not opened', async () => {
  const { frame } = await open([note(1), pick('one'), note(2), pick('two')]);
  await frame.getByRole('button', { name: /Test me first/ }).click();
  await steady(frame);
  for (const answers of [true, false]) {
    if (answers) {
      await now(frame).locator('.opt').first().click();
      await press(frame);
      await press(frame);
    } else await beside(frame, 'Skip').click();
    await steady(frame);
  }
  for (let k = 0; k < 4 && !(await at(frame)).includes('recap'); k++) {
    if (await beside(frame, 'Skip').count()) await beside(frame, 'Skip').click();
    else await press(frame);
    await steady(frame);
  }
  assert.equal(await label(frame), 'Go to step 1');
  await press(frame);
  assert.equal(await at(frame), 'step-n1');
  await press(frame);
  assert.equal(await at(frame), 'step-one', 'and on from there step by step');
});

test('the foot over what scrolls has its rule from edge to edge, and a Check that is off has a hairline', async () => {
  const long = { ...note(1), text: Array.from({ length: 7 }, (_, i) => `Line ${i} of a note that is longer than the window, so that its foot stays in view over it.`).join('\n\n') };
  const { tab, frame, setContext } = await open([long, pick('one')], { context: FULL });
  await tab.setViewportSize({ width: 800, height: 360 });
  setContext({});
  await press(frame);
  await steady(frame);
  await until(() => now(frame).locator('.acts.stuck').count(), Boolean, 'the foot to stay in view');
  const rule = await now(frame).locator('.acts').evaluate((acts) => {
    const over = getComputedStyle(acts, '::before');
    const hair = getComputedStyle(acts).borderTopColor;
    return { drawn: over.borderTopWidth, same: over.borderTopColor === hair, wide: parseFloat(over.width) - acts.getBoundingClientRect().width };
  });
  assert.equal(rule.drawn, '1px');
  assert.ok(rule.same && rule.wide >= 0, JSON.stringify(rule));
  await goTo(frame, 'one');
  assert.ok(await primary(frame).evaluate((go) => { const { borderTopColor, borderTopWidth } = getComputedStyle(go); return go.getAttribute('aria-disabled') && borderTopWidth === '1px' && !/, 0\)$/.test(borderTopColor); }));
});

test('the numbers of ten steps or more stand clear of their marks', async () => {
  const { frame } = await open(Array.from({ length: 11 }, (_, i) => note(i + 1)), { context: FULL });
  for (let k = 0; k < 12; k++) await press(frame);
  await steady(frame);
  const gaps = await frame.locator('.ol-box .chip:visible').evaluateAll((all) => all.map((c) => [c.querySelector('.n'), c.querySelector('.disc')]).filter(([n, d]) => n && d && /\d/.test(n.textContent)).map(([n, d]) => {
    const range = document.createRange();
    range.selectNodeContents(n);
    return [n.textContent, Math.round((d.getBoundingClientRect().left - range.getBoundingClientRect().right) * 10) / 10];
  }));
  assert.ok(gaps.some(([n]) => n.length === 2), JSON.stringify(gaps));
  for (const [n, gap] of gaps) assert.ok(gap >= 3.5, `${n}: ${gap}px`);
});

test('in the dark a round part in ink has a light rim', async () => {
  const rig = { type: 'rig', id: 'atom', title: 'An atom', sources: [1], parts: [{ id: 'ball', shape: 'sphere', size: [2, 2, 2], tone: 'ink' }, { id: 'rod', parent: 'ball', shape: 'cylinder', size: [0.5, 2, 0.5], at: [0, 1, 0], offset: [0, 1, 0], axis: 'z', tone: 'ink' }], keyframes: [{ t: 0, caption: 'A ball and a rod.' }, { t: 1, caption: 'The rod turns.', joints: { rod: 40 } }] };
  const light = {};
  for (const theme of ['dark', 'light']) {
    const { frame, tab } = await open([rig, note(1)], { context: claude(theme, { plain: true }) });
    await press(frame);
    await steady(frame);
    const shot = await now(frame).locator('canvas').screenshot({ path: process.env.SHOTS_RIG && `${process.env.SHOTS_RIG}/rig-${theme}.png` });
    // How many pixels of the picture are as light as an edge in the dark.
    light[theme] = await tab.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
      const g = canvas.getContext('2d');
      g.drawImage(img, 0, 0);
      const { data } = g.getImageData(0, 0, img.width, img.height);
      let n = 0;
      for (let i = 0; i < data.length; i += 4) n += data[i] > 150 && data[i + 1] > 150 && data[i + 2] > 140;
      return n;
    }, `data:image/png;base64,${shot.toString('base64')}`);
  }
  assert.ok(light.dark > 600, `${light.dark} light pixels round the parts`);
});
