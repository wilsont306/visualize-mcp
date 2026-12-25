// npm run test:host (this file: node --test page-tests/host-small.js)
//
// A photo's credit, and Ask and the other messages in a lesson opened as a page of its own, where there is no chat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openHost, useHost, now, primary, press, until, mediaFor, results, opened, picture, browser, loadClip, trackHands } from './harness.js';
import { buildLesson } from '../src/page.js';
import { background, offered } from '../src/page/alone.js';
import { readLesson } from '../src/lesson/check.js';

useHost(['quicksort', 'balisong-y2k', 'photosynthesis-notes']);

test('a photo’s credit names its author and licence, or says that they are on Wikimedia Commons, which it links to', { timeout: 25000 }, async () => {
  const cases = [
    [{}, 'Photo: Mat Fascione, CC BY-SA 2.0, Wikimedia Commons'],
    [{ author: null, license: null, unchecked: true }, 'Photo: author and licence on Wikimedia Commons'],
    [{ author: null }, 'Photo: CC BY-SA 2.0, author on Wikimedia Commons'],
    [{ license: null }, 'Photo: Mat Fascione, licence on Wikimedia Commons'],
  ];
  for (const [changes, says] of cases) {
    const host = await openHost({ openLinks: {} });
    try {
      await host.tab.route(/upload\.wikimedia\.org/, (route) => route.fulfill({ contentType: 'image/svg+xml', body: picture(960, 533) }));
      const { args, result } = results.quicksort;
      const { lesson: photo } = mediaFor('landscape');
      await host.bridge.sendToolInput({ arguments: args });
      await host.bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, media: { lesson: { ...photo, ...changes } } } });
      await opened(host.frame);
      const credit = now(host.frame).locator('.credit');
      assert.equal(await credit.textContent(), says);
      assert.equal(await credit.locator('a').getAttribute('href'), photo.page);
    } finally {
      await host.tab.close();
    }
  }
});

// ---- A lesson on a page of its own ---------------------------------------------------------------------------------

// The quicksort lesson as the website and the file on the student's disk have it: baked into the page, with no host.
// Claude's address is answered here, and what was opened is kept. change: fields of the lesson to put in place of its own.
async function alone(context = {}, ex = 'quicksort', change = {}) {
  const { lesson: whole, brief } = results[ex].result.structuredContent;
  const lesson = { ...whole, ...change };
  const html = await buildLesson({ lesson, brief, media: {} });
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 900 }, reducedMotion: 'reduce', ...context });
  const opens = [];
  await ctx.route(/^https?:/, (r) => r.abort());
  await ctx.route('https://lesson.test/', (r) => r.fulfill({ contentType: 'text/html', body: html }));
  await ctx.route('https://claude.ai/**', (r) => (opens.push(new URL(r.request().url())), r.fulfill({ contentType: 'text/html', body: 'Claude' })));
  const page = await ctx.newPage();
  await page.goto('https://lesson.test/');
  await page.waitForSelector('html[data-ready]');
  const typed = () => until(() => opens.at(-1)?.searchParams.get('q'), Boolean, 'Claude to open');
  return { ctx, page, opens, typed, lesson, brief };
}
const note = (page) => page.locator('#tutor-note').textContent();

test('with no chat, a question under Ask opens in Claude in a new tab, typed in, with what Claude has to know of the lesson; a line says so first', { timeout: 25000 }, async () => {
  const { ctx, page, opens, typed, lesson } = await alone();
  try {
    await primary(page).click();
    await page.locator('#ask-btn').click();
    const list = now(page).locator('.ask-list');
    assert.equal(await list.locator('.small-note').textContent(), 'A question opens in Claude in a new tab, typed in and ready to send.');
    assert.equal(opens.length, 0, 'nothing leaves before a press');
    const first = list.locator('.btn-row').first();
    const words = (await first.textContent()).trim();
    await first.click();
    const text = await typed();
    const [url] = opens;
    assert.equal(url.origin + url.pathname, 'https://claude.ai/new');
    assert.ok(url.href.length <= 6000);
    const step = lesson.blocks[0];
    for (const part of [words, `“${lesson.topic}”`, `“${step.title}”`, lesson.goal, step.text.slice(0, 60)]) assert.ok(text.includes(part), `${part} in ${text}`);
    await until(() => ctx.pages().length, (n) => n === 2, 'a tab of its own; the lesson stays');
    assert.equal(await note(page), 'It’s in Claude, in the new tab: send it there. No new tab? Copy it.');
    assert.equal(await page.locator('#copy-text').isVisible(), false);
    assert.equal(await page.locator('#copy-btn').isVisible(), true);
  } finally {
    await ctx.close();
  }
});

test('with no chat, each question has Copy beside it, and the arrows move through the questions', { timeout: 25000 }, async () => {
  const { ctx, page, opens } = await alone({ permissions: ['clipboard-read', 'clipboard-write'] });
  try {
    await primary(page).click();
    await page.locator('#ask-btn').click();
    const rows = now(page).locator('.ask-list .btn-row');
    await page.keyboard.press('ArrowDown');
    assert.equal(await rows.nth(1).evaluate((b) => b === document.activeElement), true);
    const words = (await rows.nth(1).textContent()).trim();
    await now(page).getByRole('button', { name: 'Copy this question' }).nth(1).click();
    await until(() => note(page), (t) => t === 'Copied. Paste it into a new chat.', 'the copy');
    assert.ok((await page.evaluate(() => navigator.clipboard.readText())).includes(words));
    assert.equal(opens.length, 0);
  } finally {
    await ctx.close();
  }
});

test('with no chat, the recap’s explanation opens in Claude with the sources to check it against, and one too long for an address is offered to copy', { timeout: 25000 }, async () => {
  const { ctx, page, opens, typed, brief } = await alone();
  try {
    await page.locator('.step[data-state="now"]').waitFor();
    await page.locator('#map-list [data-step="recap"], #chips [data-step="recap"]').first().click();
    const send = now(page).getByRole('button', { name: 'Open in Claude' });
    assert.match(await now(page).locator('.explain-back .small-note').last().textContent(), /^It opens in a new tab, where Claude checks/);
    await page.locator('#explain-text').fill('It splits the list round a pivot.');
    await send.click();
    const text = await typed();
    assert.ok(text.includes('It splits the list round a pivot.') && text.includes(brief.sources[0].url), text);
    await page.locator('#explain-text').fill('Ж'.repeat(3000));
    await send.click();
    await until(() => page.locator('.explain-back').textContent(), (t) => /too long to open in Claude by itself/.test(t), 'what to do instead');
    assert.ok((await page.locator('#copy-text').inputValue()).includes('Ж'.repeat(3000)), 'whole');
    assert.equal(opens.length, 1);
  } finally {
    await ctx.close();
  }
});

test('with no chat, a part of the student’s own notes among the sources goes by its page', { timeout: 25000 }, async () => {
  const { ctx, page, typed, brief } = await alone({}, 'photosynthesis-notes');
  try {
    await page.locator('.step[data-state="now"]').waitFor();
    await page.locator('#map-list [data-step="recap"], #chips [data-step="recap"]').first().click();
    await page.locator('#explain-text').fill('Light makes the fuel, and the fuel makes the sugar.');
    await now(page).getByRole('button', { name: 'Open in Claude' }).click();
    const text = await typed();
    const [own, web] = [brief.sources.find((s) => !s.url), brief.sources.find((s) => s.url)];
    assert.ok(text.includes(`(my notes, ${own.part})`) && text.includes(`(${web.url})`), text);
    assert.doesNotMatch(text, /undefined/);
  } finally {
    await ctx.close();
  }
});

test('with no chat, the line that says a press opens Claude stands by the button that does it, and more problems go with those done', { timeout: 60000 }, async () => {
  const { ctx, page, typed, lesson } = await alone();
  try {
    await page.locator('#map-list [data-step="practice"], #chips [data-step="practice"]').first().click();
    const { problems } = lesson.blocks.find((b) => b.id === 'practice');
    for (let k = 1; k < problems.length; k++) await now(page).getByRole('button', { name: 'Skip', exact: true }).click();
    await now(page).locator('.answer').fill(String(problems.at(-1).answer ?? problems.at(-1).accept[0]));
    await primary(page).click();
    const more = now(page).getByRole('button', { name: 'More problems like these' });
    assert.equal(await more.evaluate((b) => b.nextElementSibling.textContent), 'Opens in Claude, in a new tab.');
    await more.click();
    const text = await typed();
    for (const p of problems) assert.ok(text.includes(p.q.slice(0, 60)), text);
    assert.doesNotMatch(text, /practice tool/);
  } finally {
    await ctx.close();
  }
});

test('with no chat, the recap says that Practise more opens Claude, once that is its button', { timeout: 25000 }, async () => {
  const { blocks } = results.quicksort.result.structuredContent.lesson;
  const { ctx, page, typed, lesson } = await alone({}, 'quicksort', { blocks: blocks.filter((b) => b.type === 'note').slice(0, 1) });
  try {
    await press(page);
    await press(page);
    assert.match(await primary(page).textContent(), /Practise more/);
    assert.equal(await now(page).locator('.why-off').textContent(), 'Opens in Claude, in a new tab.');
    await press(page);
    assert.ok((await typed()).includes(lesson.topic));
  } finally {
    await ctx.close();
  }
});

test('with no chat, a comparison of two clips goes to Claude in a new tab, and the line under its button says so', { timeout: 60000 }, async () => {
  const { blocks } = results['balisong-y2k'].result.structuredContent.lesson;
  const { ctx, page, typed } = await alone({}, 'balisong-y2k', { blocks: blocks.filter((b) => b.type === 'footage') });
  try {
    await press(page);
    await trackHands(page);
    await loadClip({ tab: page, frame: page });
    await now(page).locator('.pro-compare > summary').click();
    await loadClip({ tab: page, frame: page }, 'Load the pro clip');
    await now(page).getByRole('button', { name: 'Track and compare' }).click();
    const send = now(page).getByRole('button', { name: 'Ask Claude about this' });
    await send.waitFor({ timeout: 40000 });
    assert.equal(await now(page).locator('.report .tutor-note').textContent(), 'Opens in Claude, in a new tab.');
    await send.click();
    assert.match(await typed(), /I compared my attempt at .* they match \d+%/);
  } finally {
    await ctx.close();
  }
});

test('with no chat, Ask on a question about a drawing’s parts gives Claude the names to choose from, and not which is which', { timeout: 25000 }, async () => {
  const { blocks } = results['balisong-y2k'].result.structuredContent.lesson;
  const quiz = blocks.find((b) => b.type === 'quiz');
  const q = quiz.questions.find((x) => x.kind === 'label');
  const drawing = blocks.find((b) => b.id === q.diagram);
  const { ctx, page, typed } = await alone({}, 'balisong-y2k', { blocks: [drawing, { ...quiz, questions: [q] }] });
  try {
    await press(page);
    await press(page);
    await page.locator('#ask-btn').click();
    await now(page).locator('.ask-list .btn-row').first().click();
    const text = await typed();
    const names = q.targets.map((t) => drawing.labels.find((l) => l.on === t).text).sort();
    assert.ok(text.includes(`It shows a drawing, “${drawing.title}”, with ${names.length} numbered parts to name. The names to choose from: ${names.map((n) => `“${n}”`).join(', ')}.`), text);
  } finally {
    await ctx.close();
  }
});

test('with no chat, nothing on the page speaks of one, and a lesson that can’t be shown is asked for by its name', { timeout: 25000 }, async () => {
  const { ctx, page } = await alone();
  try {
    await page.locator('#settings-btn').click();
    await page.locator('#about summary').click();
    assert.doesNotMatch(await page.locator('#settings').innerText(), /chat/i);
    await page.getByRole('radio', { name: 'Match the device' }).waitFor();
    assert.equal(await page.locator('#copy-text').getAttribute('aria-label'), 'Your message, to copy into a new chat');
  } finally {
    await ctx.close();
  }
  const broken = await alone({}, 'quicksort', { blocks: [] });
  try {
    await broken.page.locator('#retry').click();
    assert.ok((await broken.typed()).includes(`Can you make the lesson “${broken.lesson.topic}” again?`));
  } finally {
    await broken.ctx.close();
  }
});

test('with no chat, what goes with a question names its options and never its answer', { timeout: 25000 }, async () => {
  const { lesson } = results.quicksort.result.structuredContent;
  const quiz = lesson.blocks.find((b) => b.type === 'quiz').questions[0];
  const text = background(lesson, 'Can you give me a hint?', { block: lesson.blocks.find((b) => b.type === 'quiz'), seen: offered(quiz) });
  for (const o of quiz.options) assert.ok(text.includes(o));
  assert.ok(!text.includes(quiz.because) && !quiz.why.filter(Boolean).some((w) => text.includes(w)));
  assert.equal(offered({ kind: 'order', items: ['b first', 'a then', 'c last'] }), 'I can put these in order: “a then”, “b first”, “c last”.');
  assert.equal(offered({ kind: 'number', answer: 4 }), null);
  // What a question shows goes along, without a name the page still hides.
  const eye = { title: 'An eye', labels: [{ on: 'a', text: 'lens' }, { on: 'b', text: 'retina' }] };
  assert.equal(offered({ kind: 'text', highlight: ['b'], hide: ['b'] }, eye), 'It shows a drawing, “An eye”, with these parts: “lens”, one marked “?”. Lit up: one marked “?”.');
  assert.equal(offered({ kind: 'scene', options: ['It turns', 'It stays'], picture: { caption: 'A lock, cut open' } }), 'It shows a picture in 3D: “A lock, cut open”. I can choose from: “It turns”, “It stays”.');
  assert.equal(offered({ kind: 'choice', options: ['Ice', 'Salt'], image: { alt: 'White cubes' } }), 'It shows a photo: “White cubes”. I can choose from: “Ice”, “Salt”.');
});

test('a chat that takes no messages offers the text to copy, as before, and opens nothing', { timeout: 25000 }, async () => {
  const { tab, frame, bridge } = await openHost({ openLinks: {} });
  const opened2 = [];
  tab.on('popup', (p) => opened2.push(p.url()));
  try {
    const { args, result } = results.quicksort;
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    await frame.locator('#ask-btn').click();
    assert.equal(await now(frame).locator('.ask-list .small-note').textContent(), 'The answer comes in the chat. Ask anything else there.');
    assert.equal(await now(frame).getByRole('button', { name: 'Copy this question' }).count(), 0);
    await now(frame).locator('.ask-list .btn-row').first().click();
    await until(() => frame.locator('#tutor-note').textContent(), (t) => t === 'Copy this into the chat to send it.', 'the text to copy');
    const text = await frame.locator('#copy-text').inputValue();
    assert.ok(text && !/can’t see the lesson/.test(text));
    assert.deepEqual(opened2, []);
  } finally {
    await tab.close();
  }
});

// ---- Small faults of the page -------------------------------------------------------------------------------------

// The quicksort lesson with these blocks in place of its own, opened in the frame at its first step.
async function showing(blocks, { level = 'intermediate', ...size } = {}) {
  const { problems } = readLesson({ ...results.quicksort.result.structuredContent.lesson, level, blocks: blocks.map((b) => ({ summary: 'Short.', sources: [1], ...b })) }, results.quicksort.result.structuredContent);
  assert.deepEqual(problems, []);
  const host = await openHost({ openLinks: {}, message: { text: {} } }, undefined, { width: 760, ...size });
  const { args, result } = results.quicksort;
  await host.bridge.sendToolInput({ arguments: args });
  await host.bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, lesson: { ...result.structuredContent.lesson, level, blocks: blocks.map((b) => ({ summary: 'Short.', sources: [1], ...b })) } } });
  await opened(host.frame);
  await primary(host.frame).click();
  return host;
}

test('a worked solution whose answer ends in a full stop has one', { timeout: 60000 }, async () => {
  const problem = (options) => ({ kind: 'choice', q: `What is left of ${options.length}?`, options, answer: 0, why: options.map((_, k) => (k ? 'Count again.' : null)), solution: ['Take one away.'] });
  const { tab, frame } = await showing([{ type: 'practice', id: 'p', title: 'Left', problems: [problem(['One is left.', 'None is left.']), problem(['One', 'None', 'Two'])] }]);
  try {
    for (const [wrong, words] of [['None is left.', 'The answer is One is left.'], ['None', 'The answer is One.']]) {
      await now(frame).locator('.opt', { hasText: wrong }).click();
      await primary(frame).click();
      await now(frame).getByRole('button', { name: 'Show solution' }).click();
      const said = await until(() => now(frame).locator('.band').allTextContents().then((all) => all.join(' ')), (t) => t.includes('The answer is'), 'the solution');
      assert.ok(said.includes(words) && !/\.[.:]/.test(said), said);
      await primary(frame).click();
    }
  } finally {
    await tab.close();
  }
});

const OVERLAP = {
  type: 'diagram', id: 'parts', title: 'Two parts', view: [160, 80],
  shapes: [{ kind: 'path', id: 'rod', points: [[10, 40], [100, 40]] }, { kind: 'circle', id: 'ball', at: [60, 40], r: 20, style: 'filled' }, { kind: 'circle', id: 'other', at: [130, 40], r: 14, style: 'shaded' }],
  labels: [{ on: 'ball', text: 'ball' }, { on: 'other', text: 'other' }],
};
test('an answer that ends in dots or “a.m.” keeps them in the list of why each is wrong', { timeout: 60000 }, async () => {
  const q = { kind: 'choice', q: 'What comes next?', options: ['Eight.', 'It goes 2, 4, 6...', 'At 10 a.m.', 'None is left.'], answer: 0, why: [null, 'It stops.', 'No clock here.', 'One is.'], because: 'Two more each time.' };
  const { tab, frame } = await showing([{ type: 'quiz', id: 'q', title: 'Next', questions: [q] }]);
  try {
    const pick = async (words) => {
      await now(frame).locator('.opt', { hasText: words }).click();
      await press(frame);
    };
    await pick('None is left.');
    await now(frame).getByRole('button', { name: 'Try again' }).click();
    await pick('None is left.');
    await now(frame).getByText('Why each wrong answer is wrong').click();
    assert.deepEqual(await now(frame).locator('.band details li').allTextContents(), ['It goes 2, 4, 6...: It stops.', 'At 10 a.m.: No clock here.', 'None is left: One is.']);
    // It comes back in the review, with what was said.
    await press(frame);
    await until(() => now(frame).textContent(), (t) => t.includes('You said “None is left.” Try it again.'), 'the review');
  } finally {
    await tab.close();
  }
});

test('a filled part that steps back is paler, and what is behind it still does not show through', { timeout: 60000 }, async () => {
  const { tab, frame } = await showing([OVERLAP, { type: 'steps', id: 'how', title: 'Look', diagram: 'parts', items: [{ text: 'Look at the other one.', highlight: ['other'] }, { text: 'Look at the ball.', highlight: ['ball'] }] }]);
  try {
    const ball = () => now(frame).locator('[data-shape="ball"] .fill').evaluate((e) => {
      let seen = 1;
      for (let at = e; at; at = at.parentElement) seen *= Number(getComputedStyle(at).opacity);
      return [seen, getComputedStyle(e).fill];
    });
    const [, whole] = await ball();
    await primary(frame).click();
    await now(frame).locator('.drawing.dim [data-shape="ball"] .fill').waitFor();
    const [seen, paler] = await until(ball, ([, fill]) => fill !== whole, 'the ball to step back');
    assert.equal(seen, 1, 'nothing shows through it');
    assert.notEqual(paler, whole);
  } finally {
    await tab.close();
  }
});

test('the pseudocode beside a run folds to the line in play and gives the bars its room; for a beginner it starts so', { timeout: 60000 }, async () => {
  const run = { type: 'algorithm', id: 'run', title: 'Merge them', algorithm: 'merge', input: [3, 6, 4, 9, 7, 2, 8, 1] };
  for (const level of ['intermediate', 'beginner']) {
    const { tab, frame } = await showing([run], { level, width: 1200, height: 900 });
    try {
      const at = () => now(frame).evaluate((c) => ({ lines: [...c.querySelectorAll('.pseudo li')].filter((li) => getComputedStyle(li).visibility === 'visible').length, bars: c.querySelector('.bars').offsetWidth }));
      const fold = () => now(frame).locator('.algo-lines summary').click();
      if (level === 'beginner') await fold();
      const open = await at();
      await fold();
      const folded = await at();
      assert.deepEqual([open.lines, folded.lines], [5, 1], level);
      assert.ok(folded.bars > open.bars * 1.3, `${level}: ${folded.bars} after ${open.bars}`);
    } finally {
      await tab.close();
    }
  }
});

test('the bars of a merge keep one scale, and the new list shows under them until it is copied back', { timeout: 60000 }, async () => {
  const input = [3, 6, 4, 9, 7, 2, 8, 1];
  const { tab, frame } = await showing([{ type: 'algorithm', id: 'run', title: 'Merge them', algorithm: 'merge', input }], { width: 390 });
  try {
    const look = () => now(frame).evaluate((c) => ({
      bars: [...c.querySelectorAll('.bar')].map((b) => [Number(b.textContent), b.getBoundingClientRect().height]),
      list: [...c.querySelectorAll('.merged span')].map((s) => s.textContent).filter(Boolean).map(Number),
      caption: c.querySelector('.algo-note').getBoundingClientRect().top - c.querySelector('.bars').getBoundingClientRect().top,
      last: /^Continue|Check/.test(c.querySelector('[data-primary]').textContent),
      heading: c.querySelector('.merged').checkVisibility({ visibilityProperty: true }),
    }));
    const start = await look();
    assert.equal(start.heading, false, 'no heading over nothing');
    const tall = new Map(start.bars);
    for (let k = 0; k < 80; k++) {
      await primary(frame).click();
      const { bars, list, caption, last, heading } = await look();
      assert.equal(heading, list.length > 0 || !last, `its heading at move ${k + 1}`);
      if (last) return;
      for (const [v, height] of bars) assert.ok(Math.abs(height - tall.get(v)) < 0.6, `${v} is as tall at move ${k + 1}`);
      for (const v of input) assert.ok(list.includes(v) || bars.some(([x]) => x === v), `${v} is in sight at move ${k + 1}`);
      assert.ok(Math.abs(caption - start.caption) < 0.6, `the caption stays where it is at move ${k + 1}`);
    }
    assert.fail('the run did not end');
  } finally {
    await tab.close();
  }
});
