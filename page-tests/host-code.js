// npm run test:host (this file: node --test page-tests/host-code.js)
//
// Code with lines of its own in a question, its options and what is said of the answer: it keeps its lines and indents, and
// the page does not go sideways for it; its lines have numbers where the question or what is said of it goes by them. Steps
// that go through a program of the lesson have it beside them, with the lines of the step in play lit. And a guess at what a
// program prints, with real Python: its hint, the reason after it and in the review.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, openHost, now, press, primary, until, results, claude, goTo, toStep, went, steady, shoot, servePython } from './harness.js';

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
// blocks: the lesson's, if not those. alone: the page has the whole window, this high. python: whether Python loads.
async function open(step, { width = 717, touch = false, theme = 'light', blocks = null, alone = null, python = false } = {}) {
  const mode = alone ? { displayMode: 'fullscreen', availableDisplayModes: ['inline', 'fullscreen'] } : {};
  const host = await openHost({ message: {} }, { ...claude(theme, { plain: true }), ...mode, ...(touch ? { deviceCapabilities: { touch: true } } : {}) }, { width, touch });
  if (alone) await host.tab.setViewportSize({ width, height: alone });
  if (python) await servePython(host.tab);
  const { args, result } = results.quicksort;
  const lesson = {
    topic: 'Lists in Python', goal: 'Say what a loop prints.', keyPoints: undefined, image: undefined, pace: 'steps',
    blocks: blocks ?? [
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
  assert.equal(await now(frame).locator('p.q').evaluate((el) => el.outerHTML.replace(/ id="[^"]*"/, '')), '<p class="q">What is <span dir="ltr" class="formula"><code dir="ltr">len([1, 2])</code>?</span></p>', 'a line of text, its short code in one piece');
  await tab.close();
});

test('under "Notes on the wrong answers" an option stands as it was written, over its note', async () => {
  const options = ['`while n > 3:`', '`while n > 3`', '`n > 3`'];
  const { tab, frame, card } = await open('check', { blocks: [{ type: 'quiz', id: 'check', title: 'A loop', questions: [{ kind: 'choice', q: 'Which line starts a loop?', options, answer: 1, why: ['A tip.', null, 'It only asks.'], because: 'It says while.' }], sources: [1] }] });
  await pick(frame, card, 1);
  await card.getByText('Notes on the wrong answers').click();
  assert.deepEqual(await card.locator('.band details li').allInnerTexts(), ['while n > 3:\nA tip.', 'n > 3\nIt only asks.']);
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

// The numbers beside a program, and how many characters of a line have room beside them.
const numbers = (at) => at.locator('.code-gutter .ln').allTextContents();
const room = (pre) => pre.evaluate((e) => {
  const style = getComputedStyle(e);
  const one = Object.assign(document.createElement('span'), { textContent: '0'.repeat(100) });
  one.style.cssText = `font: ${style.fontSize} ${style.fontFamily}`;
  document.body.append(one);
  const wide = one.getBoundingClientRect().width / 100;
  one.remove();
  return Math.floor((e.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)) / wide);
});

test('the lines of a question’s code have numbers where the question, or what is said of its answers, goes by them', async () => {
  const text = `What does this print?\n${LOOP}`;
  const choice = (q, more = {}) => ({ kind: 'choice', q, options: ['[4, 7]', '[7]'], answer: 0, why: [null, 'It skips one.'], because: 'The loop goes by place.', ...more });
  const { tab, frame, card } = await open('check', {
    width: 390, touch: true,
    blocks: [
      { type: 'quiz', id: 'check', title: 'What it prints', questions: [choice(text, { why: [null, 'Line 4 takes one out.'] }), choice(`Which value has n first in line 3?\n${LOOP}`), choice(text)], sources: [1] },
      { type: 'practice', id: 'sums', title: 'Now you', problems: [{ kind: 'number', q: 'What does this print?\nt = [10, 20]\nprint(t[1])', answer: 20, solution: ['Line 1 has two items.'] }, { kind: 'text', q: 'What next?', accept: ['30'], solution: ['30.'] }], sources: [1] },
    ],
  });
  const five = ['1', '2', '3', '4', '5'];
  assert.deepEqual(await numbers(card.locator('.q')), five, 'a reason names line 4');
  assert.equal(await card.locator('.q .code-show').innerText(), LOOP, 'the numbers are not in the code');
  assert.equal(await sideways(frame), 0);
  assert.ok((await room(card.locator('.q .code-show'))) >= 33, 'a phone has room for the 33 characters it shows without numbers');
  await shoot(tab, frame, 'question-code-numbers');
  const next = async () => {
    await pick(frame, now(frame), 0);
    await press(frame);
    await steady(frame);
  };
  await next();
  assert.deepEqual(await numbers(now(frame).locator('.q')), five, 'the question names line 3');
  await next();
  assert.deepEqual(await numbers(now(frame).locator('.q')), [], 'nothing goes by a number here');
  await next();
  assert.deepEqual(await numbers(now(frame).locator('.q')), ['1', '2']);
  await now(frame).locator('input').fill('20');
  await press(frame);
  await press(frame);
  await steady(frame);
  assert.deepEqual(await numbers(now(frame).locator('.earlier')), ['1', '2'], 'and in the look back');
  await tab.close();
});

const ASKED = 'def person(n):\n    print("asked", n)\n    if n > 0:\n        person(n - 1)\n    print("answers", n)\n\nperson(1)';
const GUESS = {
  type: 'code', id: 'guess', title: 'It calls itself', language: 'python', task: 'predict', prompt: 'What does this print?', code: ASKED,
  hint: 'What does line 4 wait for?', because: 'Each copy says `asked` before it calls the next. The last to start is the first to end.',
  notes: [{ line: 3, text: 'Does anybody stand in front?' }, { line: 4, text: 'It calls itself.' }], sources: [1],
};
const WALK = {
  type: 'steps', id: 'walk', title: 'Line by line', code: 'guess', sources: [1],
  items: [{ text: 'Print `asked 1`.', lines: [2] }, { text: 'Go on to line 4.', lines: [3, 4], why: 'One is more than 0.' }, { text: 'Start a fresh copy at line 1. It has an `n` of its own, and the first copy waits until this one has ended.' }, { text: 'Print `answers 0`.', lines: [5], tip: 'The second copy ends first.' }, { text: 'Go back to the copy that made this call. It goes on after line 4.', lines: [4, 5], why: 'A line that calls a function waits until that function has ended.' }],
};

for (const [place, view] of [['a phone', { width: 390, alone: 600, touch: true }], ['a chat', { width: 717, theme: 'dark' }], ['a wide window', { width: 1280, alone: 800 }]]) {
  test(`steps through a program have it by them, with the lines of the step in play lit, and it stays in view (${place})`, async () => {
    const { tab, frame, card, seen } = await open('walk', { ...view, blocks: [GUESS, WALK] });
    const box = card.locator('.steps-figure .code-follow');
    const pre = box.locator('.code-show');
    assert.equal(await pre.innerText(), ASKED);
    assert.deepEqual(await numbers(box), ['1', '2', '3', '4', '5', '6', '7']);
    assert.equal(await box.locator('button, textarea').count(), 0, 'it is only to read: no notes, no editor');
    assert.doesNotMatch(await card.textContent(), /Does anybody stand in front/, 'its notes wait for the guess');
    // Lit by the rule in the margin and strong type, so not by colour alone, and said to who can't see it.
    const marks = () => box.evaluate((el) => {
      const of = (list, k) => [...el.querySelectorAll(list)].flatMap((row, i) => (k(getComputedStyle(row)) ? [i + 1] : []));
      const strong = (s) => Number(s.fontWeight) >= 600;
      return { rule: of('.ln', (s) => s.borderLeftColor !== 'rgba(0, 0, 0, 0)'), numbers: of('.ln', strong), lines: of('.line', strong) };
    });
    const label = 'Python code, 7 lines';
    for (const [k, [lines, said]] of [[[2], ', line 2 marked'], [[3, 4], ', lines 3 and 4 marked'], [[], ''], [[5], ', line 5 marked'], [[4, 5], ', lines 4 and 5 marked']].entries()) {
      if (k) await press(frame);
      await steady(frame);
      assert.deepEqual(await marks(), { rule: lines, numbers: lines, lines }, `step ${k + 1}`);
      assert.equal(await pre.getAttribute('aria-label'), `${label}${said}`);
      // The lines and the words of the step are on the screen together.
      if (!view.alone) continue;
      const where = await frame.evaluate(() => {
        const top = (el) => el.getBoundingClientRect();
        const [code, step] = [top(document.querySelector('.step[data-state="now"] .code-follow')), top(document.querySelector('.step[data-state="now"] [aria-current="step"]'))];
        return { code: [code.top, code.bottom], step: [step.top, step.bottom], high: innerHeight, over: code.right > step.left && code.left < step.right };
      });
      assert.ok(where.code[0] >= 0 && where.code[1] <= where.high && where.step[1] <= where.high, `step ${k + 1}: ${JSON.stringify(where)}`);
      if (where.over) assert.ok(where.step[0] >= where.code[1] - 1, `step ${k + 1} is not under the code: ${JSON.stringify(where)}`);
    }
    // Numbers and lines stand level.
    const level = await box.evaluate((el) => {
      const middle = (row) => (row.getBoundingClientRect().top + row.getBoundingClientRect().bottom) / 2;
      return [...el.querySelectorAll('.line')].flatMap((line, i) => (line.textContent.trim() ? [Math.round(middle(line) - middle(el.querySelectorAll('.ln')[i]))] : []));
    });
    assert.ok(level.every((d) => Math.abs(d) <= 1), level.join());
    assert.equal(await sideways(frame), 0);
    assert.ok((await room(pre)) >= 33);
    await shoot(tab, frame, `steps-code-${view.width}`);
    assert.deepEqual(seen.errors, []);
    await tab.close();
  });
}

test('a program longer than its box scrolls there to the lines of the step, with its numbers', async () => {
  const long = Array.from({ length: 40 }, (_, i) => `line_${i + 1} = ${i + 1}`).join('\n');
  const items = [{ text: 'Start.', lines: [1] }, { text: 'Go on.', lines: [30, 31] }, { text: 'End.', lines: [40] }, { text: 'Go back.', lines: [2] }, { text: 'Both ends.', lines: [40, 1, 2, 38] }];
  const { tab, frame, card } = await open('walk', { width: 390, touch: true, alone: 844, blocks: [{ ...GUESS, task: 'run', code: long, notes: undefined, because: undefined }, { ...WALK, items }] });
  const far = card.locator('.code-far');
  for (const [k, { lines }] of items.slice(0, -1).entries()) {
    if (k) await press(frame);
    await steady(frame);
    const seen = await card.locator('.code-follow .code-wrap').evaluate((el) => {
      const [top, bottom] = [el.getBoundingClientRect().top, el.getBoundingClientRect().bottom];
      const inside = (row) => row.getBoundingClientRect().top >= top - 1 && row.getBoundingClientRect().bottom <= bottom + 1;
      const [rows, marks] = [[...el.querySelectorAll('.line.on')], [...el.querySelectorAll('.ln.on')]];
      return { high: bottom - top, rows: rows.every(inside), marks: marks.every(inside), level: rows.every((row, i) => row.getBoundingClientRect().top >= marks[i].getBoundingClientRect().top - 1 && row.getBoundingClientRect().bottom <= marks[i].getBoundingClientRect().bottom + 1), n: rows.length };
    });
    assert.deepEqual({ ...seen, high: seen.high <= 280 }, { high: true, rows: true, marks: true, level: true, n: lines.length }, `step ${k + 1}: ${seen.high}`);
    assert.ok(await far.isHidden(), 'all are in sight');
  }
  // Lines too far apart for the box: it shows the first, and a line that goes with it says which are further down.
  await press(frame);
  await steady(frame);
  assert.ok(await card.locator('.code-follow .line.on').first().evaluate((row) => row.getBoundingClientRect().top >= row.closest('.code-show').getBoundingClientRect().top - 1));
  assert.equal(await far.innerText(), 'Further down, lines 38 and 40 are marked too.');
  assert.equal(await sideways(frame), 0);
  await shoot(tab, frame, 'steps-code-far');
  await tab.close();
});

test('on touch a tap on an underlined line number opens its note, as with a mouse, and no other number is a button', async () => {
  const { tab, frame, card } = await open('guess', { width: 390, touch: true, blocks: [{ ...GUESS, task: 'run' }, WALK] });
  assert.deepEqual(await card.locator('.code-gutter button').allTextContents(), ['3', '4']);
  const four = card.locator('.code-gutter').getByRole('button', { name: 'Line 4, has a note' });
  const { width, height } = await four.boundingBox();
  assert.ok(width >= 24 && height >= 24, `${width} by ${height}`);
  await four.tap();
  await steady(frame);
  assert.match(await card.locator('.line-card').innerText(), /line 4\s*person\(n - 1\)\s*It calls itself\./);
  assert.equal(await card.getByRole('group', { name: 'Line notes' }).getByRole('button', { name: 'Line 4' }).getAttribute('aria-expanded'), 'true', 'its larger button under the code is pressed too');
  await shoot(tab, frame, 'line-note-touch');
  await four.tap();
  await steady(frame);
  assert.ok(await card.locator('.line-card').isHidden(), 'a second tap closes it, as on the larger button');
  assert.equal(await four.getAttribute('aria-expanded'), 'false');
  await tab.close();
});

test('as the code is changed the marks of the notes go along with their lines, and so does the open one; a line that is changed itself has none', async () => {
  const { tab, frame, card } = await open('guess', { blocks: [{ ...GUESS, task: 'run' }, WALK] });
  const code = card.locator('.code-edit');
  const marked = () => card.locator('.ln.noted').allTextContents();
  const about = () => card.locator('.line-card').innerText().then((t) => t.replace(/\s+/g, ' '));
  // Types text at the end of the first line that has these words.
  const type = async (words, text) => {
    await code.evaluate((box, words) => {
      const end = `${box.value}\n`.indexOf('\n', box.value.indexOf(words));
      box.setSelectionRange(end, end);
    }, words);
    await code.focus();
    await tab.keyboard.type(text);
  };
  assert.deepEqual(await marked(), ['3', '4']);
  await card.locator('.ln').nth(3).click();
  assert.match(await about(), /^line 4 person\(n - 1\) It calls itself/);
  await type('def person', '\nprint("one more")');
  assert.deepEqual(await marked(), ['4', '5']);
  assert.match(await about(), /^line 5 person\(n - 1\) It calls itself/, 'the open note has gone along');
  assert.deepEqual(await card.locator('.ln.on').allTextContents(), ['5']);
  await card.locator('.ln').nth(3).click();
  assert.match(await about(), /^line 4 if n > 0: Does anybody/);
  await type('if n > 0:', '  # changed');
  assert.deepEqual(await marked(), ['5'], 'the note was on the line as it was');
  await type('person(1)', '\nprint("the end")');
  assert.deepEqual(await marked(), ['5']);
  await code.fill('print("another program")');
  assert.deepEqual(await marked(), []);
  assert.ok(await card.locator('.line-card').isHidden(), 'its line has gone');
  const reset = card.getByRole('button', { name: 'Reset code' });
  await reset.click();
  assert.deepEqual(await marked(), ['3', '4']);
  // Enter and Tab alone change the code, too: the marks go along at once, and there is a number for each line.
  await type('def person', '\n');
  assert.deepEqual(await marked(), ['4', '5']);
  assert.equal(await card.locator('.code-gutter .ln').count(), 8);
  assert.ok(await reset.isVisible());
  await card.locator('.ln').nth(3).click();
  assert.match(await about(), /^line 4 if n > 0: Does anybody/);
  await code.evaluate((box) => box.setSelectionRange(box.value.indexOf('if n'), box.value.indexOf('if n')));
  await code.focus();
  await tab.keyboard.press('Tab');
  assert.deepEqual(await marked(), ['5'], 'the line has changed');
  await tab.close();
});

test('a program that prints nothing says so, after the guess and in the review; an error goes with the code it was in; of a long output the review shows the lines round the first difference; the recap’s arrow points the way the lines are read', { timeout: 240000 }, async () => {
  const silent = { ...GUESS, id: 'silent', title: 'Nothing at all?', code: 'def hello():\n    print("hi")\n\nhello', because: 'It is named, but not called.', notes: undefined, hint: undefined };
  const count = { ...GUESS, id: 'count', title: 'A long count', code: 'for n in range(40):\n    print("n =", n)', because: 'One line for each n.', notes: [{ line: 2, text: 'It prints once a round.' }], hint: undefined };
  const arabic = { ...GUESS, id: 'arabic', title: 'In Arabic', code: 'print("افتح")\nprint("ادخل")', because: 'The first line comes first.', notes: undefined, hint: undefined };
  const { tab, frame, card, seen } = await open('silent', { python: true, blocks: [silent, count, arabic] });
  const answer = async (at, words) => {
    await at.locator('.code-guess').fill(words);
    await press(frame);
    await until(() => at.locator('.band').textContent(), (t) => /Not quite/.test(t), 'Python to run', 180000);
  };
  const rows = (at) => at.locator('.diff > span').evaluateAll((all) => all.map((e) => e.innerText));
  const run = (at) => at.getByRole('button', { name: 'Run', exact: true }).click();
  await answer(card, 'hi');
  assert.deepEqual(await rows(card), ['You', 'hi', 'Python', '(nothing)']);
  // Run again with no change, what it says of the output is there until the code is changed.
  const again = card.getByText('It ran again. What it printed is below.');
  await card.getByRole('button', { name: 'Edit and run' }).click();
  await run(card);
  await again.waitFor();
  await shoot(tab, frame, 'prints-nothing');
  await card.locator('.code-edit').focus();
  await tab.keyboard.type('(');
  assert.equal(await again.count(), 0);
  // An error in changed code marks its line. With the lesson's own code back, the line has its note and nothing of the error.
  await toStep(frame, 2);
  await steady(frame);
  assert.match(await went(frame, 'step-silent'), /^you said hi · Python said nothing ·/);
  const second = now(frame);
  const lines = (n) => Array.from({ length: n }, (_, i) => `n = ${i}`);
  await answer(second, lines(39).join('\n'));
  await second.locator('.code-edit').fill('for n in range(40):\n    print("n =", m)');
  await run(second);
  await second.locator('.err-card').waitFor();
  assert.deepEqual(await second.locator('.ln.err').allTextContents(), ['2']);
  await second.getByRole('button', { name: 'Reset code' }).click();
  assert.deepEqual([await second.locator('.ln.err').count(), await second.locator('.ln.noted').allTextContents()], [0, ['2']]);
  assert.ok(await second.locator('.err-card').isHidden());
  await second.locator('.ln').nth(1).click();
  assert.match(await second.locator('.line-card').innerText(), /It prints once a round\.\s*Ask about this line/);
  await toStep(frame, 3);
  await steady(frame);
  await answer(now(frame), 'ادخل\nافتح');
  // In the review.
  await goTo(frame, 'silent-0-review');
  await steady(frame);
  assert.deepEqual(await rows(now(frame)), ['You predicted', 'hi', 'Python printed', '(nothing)']);
  await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
  await steady(frame);
  assert.deepEqual(await rows(now(frame)), ['You predicted', ['…', ...lines(39).slice(30)].join('\n'), 'Python printed', ['…', ...lines(40).slice(30)].join('\n')]);
  assert.deepEqual(await now(frame).locator('.diff mark').allTextContents(), ['n = 39']);
  await shoot(tab, frame, 'review-long-output');
  for (const _ of [1, 2]) await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
  assert.match(await now(frame).locator('.btn-row[data-step="arabic"]').innerText(), /You predicted “ادخل ← افتح”\./);
  assert.deepEqual(seen.errors, []);
  await tab.close();
});

test('the new case of a prediction that asks for a mend is not called a prediction in the review; the prediction itself is', async () => {
  const guess = { kind: 'predict', q: 'What happens when this runs?', options: ['It ends', 'It stops with an error'], answer: 1, why: ['It never ends.', null], because: 'No call ends it.' };
  const mend = { q: 'Which line makes it end?\n```\ndef up(n):\n    up(n + 1)\n```', options: ['`if n < 5: up(n + 1)`', '`up(5)`'], answer: 0, why: [null, 'It still calls itself.'], because: 'From 5 on there is no call.' };
  const { tab, frame, card } = await open('ends', { blocks: [{ type: 'quiz', id: 'ends', title: 'Does it end?', questions: [{ ...guess, again: mend }, guess], sources: [1] }, WALK] });
  const said = async () => [await card.locator('.card-title .eyebrow').textContent(), await card.locator('.why-off').textContent()];
  await until(said, (words) => words[1] === 'Make a prediction first', 'the question as it is first asked');
  const skip = () => card.getByRole('button', { name: 'Skip', exact: true }).click();
  await skip();
  await skip();
  await goTo(frame, 'recap');
  await press(frame);
  assert.deepEqual(await said(), ['Review 1 of 2', 'Pick an answer first']);
  await shoot(tab, frame, 'review-mend');
  await skip();
  assert.deepEqual(await said(), ['Review 2 of 2 · Predict', 'Make a prediction first']);
  await tab.close();
});

test('a guess at what a program prints: a hint before it, why it prints that first after it and in the review', { timeout: 240000 }, async () => {
  const { tab, frame, card, seen } = await open('guess', { python: true, blocks: [GUESS, WALK] });
  const band = card.locator('.band');
  const hint = card.getByRole('button', { name: 'Need a hint?' });
  assert.deepEqual(await card.locator('.acts .sec button').allTextContents(), ['Skip'], 'one button beside the main one, as before');
  await hint.click();
  assert.equal(await band.innerText().then((t) => t.replace(/\s+/g, ' ').trim()), 'Hint What does line 4 wait for?');
  assert.ok(await hint.isHidden());
  await card.locator('.code-guess').fill('asked 1, answers 1\nasked 0, answers 0');
  await press(frame);
  await until(() => band.textContent(), (t) => /Not quite/.test(t), 'Python to run', 180000);
  const said = await band.locator('p').allTextContents();
  assert.deepEqual(said.filter((t) => /^(Why|Line)/.test(t)), ['Why? Each copy says asked before it calls the next. The last to start is the first to end.', 'Line 3. Does anybody stand in front?', 'Line 4. It calls itself.']);
  assert.doesNotMatch(await band.textContent(), /wait for/, 'the hint has gone');
  assert.ok(!(await band.locator('mark').allTextContents()).some((t) => /^\s*,\s*$/.test(t)), 'the commas are no mistake');
  // In the review: the guess and what was printed, line by line as after the guess, the program with its numbers, the reason
  // first, and one colon after a line that ends in one. In the recap’s one line an arrow stands between the printed lines.
  await toStep(frame, -1);
  await press(frame);
  await steady(frame);
  const back = now(frame);
  assert.deepEqual(await back.locator('.diff > span').evaluateAll((all) => all.map((e) => e.innerText)), ['You predicted', 'asked 1, answers 1\nasked 0, answers 0', 'Python printed', 'asked 1\nasked 0\nanswers 0\nanswers 1']);
  assert.deepEqual(await numbers(back), ['1', '2', '3', '4', '5', '6', '7']);
  await back.locator('textarea.reason').fill('The last copy ends first.');
  await press(frame);
  await steady(frame);
  assert.deepEqual(await back.locator('.band .comment.hint').evaluate((el) => [...el.querySelectorAll('p:not(.band-h), li')].map((p) => p.innerText)), [
    'Each copy says asked before it calls the next. The last to start is the first to end.',
    'Line 3 if n > 0:\nDoes anybody stand in front?',
    'Line 4 person(n - 1)\nIt calls itself.',
    'Did you have it?',
  ]);
  assert.deepEqual(await back.locator('.reasons li > code').allTextContents(), ['if n > 0:', 'person(n - 1)'], 'the line stands whole, with its note on the next, so a note that starts with code is apart from it');
  await shoot(tab, frame, 'review-why-printed');
  await back.getByRole('button', { name: 'Not yet' }).click();
  await press(frame);
  await steady(frame);
  assert.match(await now(frame).locator('.btn-row[data-step="guess"]').innerText(), /You predicted “asked 1, answers 1 → asked 0, answers 0”\./);
  assert.deepEqual(seen.errors, []);
  await tab.close();
});
