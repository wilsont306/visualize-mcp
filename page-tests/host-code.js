// npm run test:host (this file: node --test page-tests/host-code.js)
//
// Code with lines of its own in a question, its options and what is said of the answer: it keeps its lines and indents, and
// the page does not go sideways for it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, openHost, now, press, primary, until, results, claude, goTo, steady, shoot } from './harness.js';

useHost();

const LOOP = 'nums = [2, 4, 6, 7]\nfor n in nums:\n    if n % 2 == 0:\n        nums.remove(n)\nprint(nums, "and this line is far too long for a phone to show it")';
const SWAP = 'for n in nums:\n    print(n)';
const QUESTIONS = [
  {
    kind: 'choice', q: `What does this print?\n\n${LOOP}\n\nPick one.`, options: ['[4, 7]', '[7]', '[2, 4]'], answer: 0, why: [null, `It skips one, as here:\n${SWAP}`, 'The 2 goes first.'],
    because: 'The loop goes by place.',
  },
  { kind: 'choice', q: 'Which one prints each number?', options: [SWAP, 'for n in nums:\n    pass', 'print(nums)'], answer: 0, why: [null, 'pass does nothing.', 'That is the list as one.'], because: 'print is in the loop.' },
  { kind: 'choice', q: 'What is `len([1, 2])`?', options: ['1', '2'], answer: 1, why: ['Count them.', null], because: 'Two things.' },
];
const PROBLEMS = [
  { kind: 'number', q: `What does this print?\n\`\`\`python\nt = [10, 20]\nprint(t[1])\n\`\`\``, answer: 20, solution: ['Places start at 0:', 'x = t[0]\nprint(x)'] },
  { kind: 'text', q: 'What prints after it?', accept: ['30'], solution: ['30.'] },
];
async function open(step, { width = 717, touch = false, theme = 'light' } = {}) {
  const host = await openHost({ message: {} }, { ...claude(theme, { plain: true }), ...(touch ? { deviceCapabilities: { touch: true } } : {}) }, { width, touch });
  const { args, result } = results.quicksort;
  const lesson = {
    topic: 'Lists in Python', goal: 'Say what a loop prints.', keyPoints: undefined, image: undefined, pace: 'steps',
    blocks: [
      { type: 'note', id: 'idea', title: 'Loops', text: 'A loop goes by place.', sources: [1] },
      { type: 'quiz', id: 'check', title: 'What it prints', questions: QUESTIONS, sources: [1] },
      { type: 'practice', id: 'sums', title: 'Now you', problems: PROBLEMS, sources: [1] },
    ],
  };
  await host.bridge.sendToolInput({ arguments: { ...args, lesson } });
  await host.bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, lesson } });
  await until(() => host.frame.evaluate(() => document.documentElement.dataset.ready), Boolean, 'the lesson to open');
  await press(host.frame);
  await goTo(host.frame, step);
  await steady(host.frame);
  return { ...host, card: now(host.frame) };
}
const sideways = (frame) => frame.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const pick = async (frame, card, k) => {
  await card.locator('.opt').nth(k).click();
  await primary(frame).click();
  await steady(frame);
};

for (const [width, touch, theme] of [[717, false, 'light'], [390, true, 'dark']]) {
  test(`a question’s code stands under its words with its lines, and scrolls in its own box (${width} px, ${theme})`, async () => {
    const { tab, frame, card, seen } = await open('check', { width, touch, theme });
    const pre = card.locator('.q .code-show');
    assert.deepEqual(await card.locator('.q > p').allTextContents(), ['What does this print?', 'Pick one.']);
    assert.equal(await pre.innerText(), LOOP);
    assert.equal(await pre.getAttribute('aria-label'), 'Code, 5 lines');
    assert.equal(await sideways(frame), 0);
    if (touch) assert.ok(await pre.evaluate((el) => el.scrollWidth > el.clientWidth), 'the long line is reached inside the box');
    await shoot(tab, frame, `question-code-${width}-${theme}`);
    // Picked wrong: the reason's own code is there, line by line.
    await pick(frame, card, 1);
    assert.equal(await card.locator('.band .code-in').first().textContent(), SWAP);
    assert.equal(await sideways(frame), 0);
    assert.deepEqual(seen.errors, []);
    await tab.close();
  });
}

test('options that are programs keep their lines, and a question with none looks as it did', async () => {
  const { tab, frame, card } = await open('check', { width: 390, touch: true });
  await pick(frame, card, 0);
  await press(frame);
  await steady(frame);
  const next = now(frame);
  assert.deepEqual(await next.locator('.opt .code-in').allTextContents(), [SWAP, 'for n in nums:\n    pass']);
  assert.equal(await sideways(frame), 0);
  assert.ok((await next.locator('.opt').first().boundingBox()).height > (await next.locator('.opt').nth(2).boundingBox()).height + 10, 'two lines');
  assert.equal(await next.locator('.opt.mono').count(), 3, 'the one of a single line is set as code beside them');
  await shoot(tab, frame, 'options-code');
  await pick(frame, next, 0);
  await press(frame);
  await steady(frame);
  assert.equal(await now(frame).locator('p.q').evaluate((el) => el.outerHTML.replace(/ id="[^"]*"/, '')), '<p class="q">What is <code dir="ltr">len([1, 2])</code>?</p>');
  await tab.close();
});

test('a practice problem and its worked solution keep code too', async () => {
  const { tab, frame, card } = await open('sums');
  assert.equal(await card.locator('.q .code-show').textContent(), 't = [10, 20]\nprint(t[1])');
  await card.locator('input').fill('20');
  await press(frame);
  assert.equal(await card.locator('.band .code-in').textContent(), 'x = t[0]\nprint(x)');
  await press(frame);
  await steady(frame);
  assert.deepEqual(await now(frame).locator('.earlier .code-in').allTextContents(), ['t = [10, 20]\nprint(t[1])'], 'and in the look back');
  await tab.close();
});
