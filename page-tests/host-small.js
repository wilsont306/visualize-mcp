// npm run test:host (this file: node --test page-tests/host-small.js)
//
// A photo's credit, and Ask and the other messages in a lesson opened as a page of its own, where there is no chat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openHost, useHost, now, primary, label, checkAs, press, until, mediaFor, results, opened, picture, browser, loadClip, trackHands, claude, SHOTS } from './harness.js';
import { buildLesson } from '../src/page.js';
import { background, offered } from '../src/page/alone.js';
import { readLesson } from '../src/lesson/check.js';
import { minutesSaid, secondsOf } from '../src/lesson/time.js';

useHost(['quicksort', 'balisong-y2k', 'photosynthesis-notes']);

test('a photo’s credit names its author and licence, or says that they are on Wikimedia Commons, which it links to', { timeout: 25000 }, async () => {
  const cases = [
    [{}, 'Picture by Mat Fascione, CC BY-SA 2.0, Wikimedia Commons'],
    [{ author: null, license: null, unchecked: true }, 'Picture, author and licence on Wikimedia Commons'],
    [{ author: null }, 'Picture, CC BY-SA 2.0, author on Wikimedia Commons'],
    [{ license: null }, 'Picture by Mat Fascione, licence on Wikimedia Commons'],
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
// Claude's address is answered here, and what was opened is kept. change: fields of the lesson to put in place of its own;
// sources: those of its research. media: its photos, by their place; marks: what stands on its <html> beside that.
async function alone(context = {}, ex = 'quicksort', change = {}, sources = null, media = {}, marks = '') {
  const { lesson: whole, brief: research } = results[ex].result.structuredContent;
  const lesson = { ...whole, ...change };
  const brief = { ...research, ...(sources && { sources }) };
  const html = await buildLesson({ lesson, brief, media });
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 900 }, reducedMotion: 'reduce', ...context });
  const opens = [];
  await ctx.route(/^https?:/, (r) => r.abort());
  await ctx.route(/upload\.wikimedia\.org/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: picture(600, 800) }));
  await ctx.route('https://lesson.test/', (r) => r.fulfill({ contentType: 'text/html', body: html.replace('<html', `<html ${marks}`) }));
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
    assert.equal(await note(page), 'It’s in Claude, in the new tab. Send it there. No new tab? Copy it.');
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

test('what a photo beside the words says is more to read while it is under the foot, though the words end over it; its credit is not', { timeout: 25000 }, async () => {
  const { blocks } = results.quicksort.result.structuredContent.lesson;
  // Low enough for the photo to be at its least height, so that it keeps its size as the view changes.
  const { ctx, page } = await alone({ viewport: { width: 1280, height: 600 } }, 'quicksort', {}, null, { [`${blocks[0].id}:0`]: mediaFor('portrait').lesson });
  try {
    await primary(page).click();
    await until(() => now(page).locator('.photo img').evaluate((img) => img.complete && img.naturalWidth > 0), Boolean, 'the photo');
    // How far each goes under the foot, and what the foot says of it.
    const foot = () =>
      now(page).evaluate((step) => {
        const acts = step.querySelector('.acts');
        const [words, caption, credit] = ['.body > p', '.photo figcaption > :first-child', '.photo .credit'].map((part) => Math.round(step.querySelector(part).getBoundingClientRect().bottom - acts.getBoundingClientRect().top));
        return { words, caption, credit, shade: getComputedStyle(acts, '::before').boxShadow !== 'none', more: document.querySelector('#next').textContent.includes('More below') };
      });
    const tall = async (under) => page.setViewportSize({ width: 1280, height: page.viewportSize().height + (await foot()).caption - under });
    await tall(16);
    await until(foot, (is) => is.words < 0 && is.caption === 16 && is.shade && is.more, 'the caption under the foot to be more to read');
    await tall(-2);
    await until(foot, (is) => is.caption === -2 && is.credit > 12 && !is.shade && !is.more, 'only the credit under it');
  } finally {
    await ctx.close();
  }
});

test('with no chat, the questions under Ask, and the line on what became of one, stand under a photo and the words beside it, as wide as the card', { timeout: 25000 }, async () => {
  const { blocks } = results.quicksort.result.structuredContent.lesson;
  const { ctx, page, typed } = await alone({ viewport: { width: 1280, height: 800 } }, 'quicksort', {}, null, { [`${blocks[0].id}:0`]: mediaFor('portrait').lesson });
  try {
    await primary(page).click();
    await until(() => now(page).locator('.photo img').evaluate((img) => img.complete && img.naturalWidth > 0), Boolean, 'the photo');
    // Whether each is under the photo, and how far from the edges of the words' column it starts and ends.
    const lies = (sel) =>
      now(page).evaluate((step, sel) => {
        const box = (e) => e.getBoundingClientRect();
        const [photo, words, room] = ['.photo', '.body > p', '.body'].map((part) => box(step.querySelector(part)));
        const parts = [...step.querySelectorAll(sel)].map(box);
        return { beside: words.left > photo.right && words.bottom < photo.bottom, parts: parts.map((r) => [r.top >= photo.bottom, Math.round(r.left - room.left), Math.round(r.right - room.right)]) };
      }, sel);
    await page.locator('#ask-btn').click();
    const { beside, parts } = await lies('.ask-row');
    assert.ok(beside && parts.length > 2, 'the words are beside the photo, and end before it');
    assert.deepEqual(parts, parts.map(() => [true, -12, 12]), 'each question is a whole row under the photo');
    await now(page).locator('.ask-list .btn-row').first().click();
    await typed();
    assert.match(await note(page), /^It’s in Claude/);
    assert.deepEqual((await lies('.tutor')).parts, [[true, 0, 0]], 'the line on it, and Copy under it');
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

test('with no chat, the message of the recap names the web pages the lesson cites first, then the student’s notes with what they say, then the rest; and how many did not fit', { timeout: 60000 }, async () => {
  // Five parts of notes, then eight pages, as research on someone's notes has them. The lesson cites both, but for the last page.
  const parts = ['The two curves', 'A price that is off', 'Along or across', 'The coffee case', 'An exercise'].map((title, i) => ({ id: i + 1, type: 'notes', title, part: `point ${i + 1}`, note: `Point ${i + 1} in short: which way each of them goes.` }));
  const pages = Array.from({ length: 8 }, (_, i) => ({ id: i + 6, type: 'book', title: `Chapter ${i + 1}: how a price is found, in a book for beginners`, url: `https://books.test/economics/chapter-${i + 1}/how-a-price-is-found`, note: 'Read as a search extract only.' }));
  const { blocks } = results.quicksort.result.structuredContent.lesson;
  const cited = blocks.map((b, i) => ({ ...b, sources: [(i % 5) + 1, 6 + i, 12 - i] }));
  const { ctx, page, opens, typed } = await alone({}, 'quicksort', { blocks: cited }, [...parts, ...pages]);
  try {
    await page.locator('.step[data-state="now"]').waitFor();
    await page.locator('#map-list [data-step="recap"], #chips [data-step="recap"]').first().click();
    const send = async (words) => {
      const before = opens.length;
      await page.locator('#explain-text').fill(words);
      await now(page).getByRole('button', { name: 'Open in Claude' }).click();
      await until(() => opens.length, (n) => n > before, 'Claude to open');
      assert.ok(opens.at(-1).href.length <= 6000, 'an address a browser takes');
      return (await typed()).split('These are the lesson’s sources.\n')[1].split('\n');
    };
    const line = (s) => (s.url ? `- ${s.title} (${s.url})` : `- ${s.title} (my notes, ${s.part}). ${s.note}`);
    assert.deepEqual(await send('Where the curves cross.'), [...pages.slice(0, 7), ...parts, pages[7]].map(line));
    // A long explanation leaves room for fewer: whole ones, in the same order.
    const some = await send('Where the two curves cross, buyers want what sellers bring. '.repeat(45));
    const { length } = some.slice(0, -1);
    assert.ok(length >= 2 && length < 13, `${length} sources`);
    assert.deepEqual(some.slice(0, 2), pages.slice(0, 2).map(line));
    assert.equal(some.at(-1), `(${13 - length} more did not fit in here.)`);
  } finally {
    await ctx.close();
  }
});

test('with no chat, the line about a question goes with it as the next question or part comes; the recap’s line keeps its Copy while it speaks of it', { timeout: 60000 }, async () => {
  const SENT = 'It’s in Claude, in the new tab. Send it there.';
  const goTo = (page, id) => page.locator(`#map-list [data-step="${id}"], #chips [data-step="${id}"]`).first().click();
  const ask = async (page) => {
    await page.locator('#ask-btn').click();
    await now(page).locator('.ask-list .btn-row').first().click();
    await until(() => note(page), (t) => t === `${SENT} No new tab? Copy it.`, 'the line about it');
    assert.ok(await page.locator('#tutor').isVisible());
  };
  {
    const { ctx, page, lesson } = await alone();
    try {
      // Asked about the first problem; the second is there, and nothing was asked about that.
      await goTo(page, 'practice');
      const [first] = lesson.blocks.find((b) => b.id === 'practice').problems;
      await ask(page);
      await now(page).locator('.answer').fill(String(first.answer));
      await press(page);
      assert.ok(await page.locator('#tutor').isVisible(), 'still about the problem on the card');
      await press(page); // Next problem
      assert.equal(await page.locator('#tutor').isVisible(), false, 'gone with it');

      // The recap's message: away from it and back, its text is still there to copy.
      await goTo(page, 'recap');
      const line = now(page).locator('.explain-back .small-note').last();
      await page.locator('#explain-text').fill('It splits the list round a pivot.');
      await now(page).getByRole('button', { name: 'Open in Claude' }).click();
      await until(() => line.textContent(), (t) => t === `${SENT} No new tab? Copy it.`, 'the line about it');
      const text = await page.locator('#copy-text').inputValue();
      await goTo(page, lesson.blocks[0].id);
      assert.equal(await page.locator('#tutor').isVisible(), false, 'not on another step');
      await goTo(page, 'recap');
      assert.ok(await now(page).locator('#copy-btn').isVisible(), 'Copy is back with the line');
      assert.equal(await line.evaluate((l) => l.nextElementSibling.id), 'tutor', 'under it');
      assert.equal(await page.locator('#copy-text').inputValue(), text);
      // Once another message has it, the line does not promise it.
      await goTo(page, lesson.blocks[0].id);
      await ask(page);
      await goTo(page, 'recap');
      assert.equal(await line.textContent(), SENT);
      assert.equal(await page.locator('#tutor').isVisible(), false);
    } finally {
      await ctx.close();
    }
  }
  const { ctx, page, lesson } = await alone({}, 'balisong-y2k');
  try {
    await goTo(page, lesson.blocks.find((b) => b.type === 'steps').id);
    await ask(page);
    await press(page);
    assert.equal(await page.locator('#tutor').isVisible(), false, 'the next part of the how-to');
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
    assert.ok(text.includes(`It shows a drawing, “${drawing.title}”, with ${names.length} numbered parts to name. The names to choose from are ${names.map((n) => `“${n}”`).join(', ')}.`), text);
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
  assert.equal(offered({ kind: 'order', items: ['b first', 'a then', 'c last'] }), 'I have to put in order “a then”, “b first”, “c last”.');
  assert.equal(offered({ kind: 'number', answer: 4 }), null);
  // What a question shows goes along, without a name the page still hides.
  const eye = { title: 'An eye', labels: [{ on: 'a', text: 'lens' }, { on: 'b', text: 'retina' }] };
  assert.equal(offered({ kind: 'text', highlight: ['b'], hide: ['b'] }, eye), 'It shows a drawing, “An eye”, with the parts “lens”, one marked “?”. Lit up is one marked “?”.');
  assert.equal(offered({ kind: 'scene', options: ['It turns', 'It stays'], picture: { caption: 'A lock, cut open' } }), 'It shows a picture in 3D, “A lock, cut open”. I can choose from “It turns”, “It stays”.');
  assert.equal(offered({ kind: 'choice', options: ['Ice', 'Salt'], image: { alt: 'White cubes' } }), 'It shows a photo, “White cubes”. I can choose from “Ice”, “Salt”.');
});

// ---- A lesson on show, as on the website ---------------------------------------------------------------------------

const onShow = (ex, change, context, marks = '') => alone({ viewport: { width: 1280, height: 900 }, ...context }, ex, change, null, {}, `data-ask="off" ${marks}`);
// What a lesson says where somebody can be asked: all that stands in the page, folded or not, but not what is hidden.
const NEEDS_CLAUDE = /Claude|\bchat\b|\btutor\b|\bAsk (about|if|what|to)\b|in your own words|Practise more|More problems|in a new tab/i;
const said = (page) => page.evaluate(() => {
  const words = [];
  for (const walk = document.createTreeWalker(document.querySelector('#nb'), NodeFilter.SHOW_TEXT); walk.nextNode(); ) {
    const { data, parentElement } = walk.currentNode;
    if (data.trim() && !parentElement.closest('[hidden], script, style, .sr')) words.push(data.trim());
  }
  return words.join(' | ');
});

test('a lesson on show has no Ask and says nothing of Claude, on any step, wrong or right, and in the settings', { timeout: 120000 }, async () => {
  for (const ex of ['quicksort', 'balisong-y2k', 'photosynthesis-notes']) {
    const { ctx, page, opens, lesson } = await onShow(ex);
    const clean = async (where) => {
      assert.equal(await page.locator('#ask-btn').isVisible(), false, `${ex}, ${where}: no Ask`);
      assert.doesNotMatch(await said(page), NEEDS_CLAUDE, `${ex}, ${where}`);
    };
    try {
      await clean('the goal');
      for (const { id, type } of lesson.blocks) {
        await page.locator(`#chips [data-step="${id}"]`).click();
        await clean(id);
        if (type !== 'quiz' && type !== 'practice') continue;
        // Through its questions to the next step: the first option picked where there are some, what the foot offers otherwise.
        for (let n = 0; (await now(page).getAttribute('id')) === `step-${id}`; n++) {
          assert.ok(n < 60, `${ex}, ${id}: it does not get on`);
          const option = now(page).locator('.opt input:enabled');
          if (await option.count()) await option.first().check();
          const main = now(page).locator('.acts [data-primary]:not([aria-disabled="true"]):visible');
          await ((await main.count()) ? main : now(page).locator('.acts button:not([data-primary]):visible')).first().click();
          await clean(`${id}, after press ${n + 1}`);
        }
      }
      await page.locator('#settings-btn').click();
      assert.equal(await page.locator('#about').isVisible(), false);
      assert.doesNotMatch(await page.locator('#settings').innerText(), /chat|About this view/i);
      assert.equal(opens.length, 0);
    } finally {
      await ctx.close();
    }
  }
});

test('on show, a reason for an answer one was not sure of stands beside the lesson’s, and leads on', { timeout: 25000 }, async () => {
  const { ctx, page, lesson } = await onShow('photosynthesis-notes');
  try {
    const { id, questions } = lesson.blocks.find((b) => b.id === 'exam');
    const k = questions.findIndex((q) => q.kind === 'choice');
    await page.locator(`#chips [data-step="${id}"]`).click();
    for (let n = 0; n < k; n++) await now(page).getByRole('button', { name: 'Skip', exact: true }).click();
    await now(page).locator(`.opt input[value="${questions[k].answer}"]`).check();
    await checkAs(page, 'Not sure');
    await now(page).locator('textarea.explain').fill('It is in my notes.');
    await primary(page).click();
    await now(page).getByText('Why is it right?').waitFor();
    assert.equal(await now(page).locator('.acts button:visible').count(), 1, 'the way on is all there is');
  } finally {
    await ctx.close();
  }
});

test('on show, a program Python did not come for is read and gone on from, without a guess, and does not come back while Python is missing; its lines without a note are no buttons', { timeout: 60000 }, async () => {
  const { blocks } = results.quicksort.result.structuredContent.lesson;
  const code = { id: 'guess', type: 'code', title: 'What does it print?', prompt: 'Read it first.', language: 'python', task: 'predict', code: 'a = [3, 1, 2]\na.sort()\nprint(a)', because: 'sort puts them in order.', notes: [{ line: 2, text: 'sort changes the list itself.' }], sources: blocks[0].sources };
  const { ctx, page } = await onShow('quicksort', { blocks: [blocks[0], code] });
  try {
    await page.locator('#chips [data-step="guess"]').click();
    await now(page).getByText('Read the code, then go on.').waitFor({ timeout: 30000 });
    assert.doesNotMatch(await said(page), NEEDS_CLAUDE);
    const pressed = await now(page).locator('.code-gutter .ln').evaluateAll((all) => all.map((one) => one.localName));
    assert.deepEqual(pressed, ['span', 'button', 'span']);
    assert.equal(await label(page), 'Continue');
    await primary(page).click();
    await now(page).getByRole('heading', { name: 'Recap' }).waitFor();
    assert.match(await now(page).innerText(), /It couldn’t be checked without Python\./);
    assert.equal(await page.locator('.step[id*=review]').count(), 0, 'the review could not check it either');
  } finally {
    await ctx.close();
  }
});

test('on show, a line’s note leads the keyboard back, also when no line has a note any more', { timeout: 60000 }, async () => {
  const { blocks } = results.quicksort.result.structuredContent.lesson;
  const code = { id: 'change', type: 'code', title: 'Turn it round', prompt: 'Print the largest first.', language: 'python', task: 'modify', code: 'a = [3, 1, 2]\na.sort()\nprint(a)', solution: 'a = [3, 1, 2]\na.sort(reverse=True)\nprint(a)', because: 'reverse turns the order round.', notes: [{ line: 2, text: 'sort changes the list itself.' }], sources: blocks[0].sources };
  const { ctx, page } = await onShow('quicksort', { blocks: [blocks[0], code] });
  try {
    await page.locator('#chips [data-step="change"]').click();
    const gutter = now(page).locator('.code-gutter').first(), line = gutter.getByRole('button'), close = now(page).getByRole('button', { name: 'Close', exact: true });
    const on = () => page.evaluate(() => document.activeElement.closest('.code-gutter, .step')?.className ?? 'nowhere');
    assert.deepEqual([await line.count(), await gutter.getAttribute('role'), await gutter.getAttribute('aria-label')], [1, 'group', 'Pick a line to read about it']);
    await line.click();
    await now(page).getByText('sort changes the list itself.').waitFor();
    await close.click();
    assert.match(await on(), /code-gutter/);
    await line.click();
    await now(page).locator('.code-edit').fill('a = [3, 1, 2]\na.sort(reverse=True)\nprint(a)'); // the line it is about is another one now
    await close.press('Enter');
    assert.deepEqual([await line.count(), await gutter.getAttribute('role'), await gutter.getAttribute('aria-label')], [0, null, null], 'there is nothing to pick');
    assert.notEqual(await on(), 'nowhere');
  } finally {
    await ctx.close();
  }
});

test('on show, a clip lesson where the page may not film says so in words of its own, and is walked to its end', { timeout: 60000 }, async () => {
  const { ctx, page, lesson } = await onShow('balisong-y2k');
  try {
    await page.addInitScript(() => { for (const policy of ['permissionsPolicy', 'featurePolicy']) Object.defineProperty(document, policy, { configurable: true, value: { allowsFeature: () => false } }); });
    await page.reload();
    await page.waitForSelector('html[data-ready]');
    let clips = 0;
    for (const { id, type } of lesson.blocks) {
      await page.locator(`#chips [data-step="${id}"]`).click();
      assert.doesNotMatch(await said(page), NEEDS_CLAUDE, id);
      if (type !== 'footage') continue;
      clips++;
      assert.match(await now(page).locator('.try-note').first().innerText(), /^The camera can’t be used here\. Film your try on your phone, then press Load my clip\.$/);
    }
    assert.ok(clips, 'the lesson has a clip');
  } finally {
    await ctx.close();
  }
});

test('on show, a lesson says how long it takes without the part it does not ask for', { timeout: 25000 }, async () => {
  const { lesson } = results.quicksort.result.structuredContent, sources = results.quicksort.result.structuredContent.brief?.references;
  const { ctx, page } = await onShow('quicksort');
  try {
    const opens = await page.locator('#cell-goal .plan-h').innerText();
    assert.ok(opens.includes(`about ${minutesSaid(secondsOf(lesson, sources, { explained: false }).all)} min`), opens);
  } finally {
    await ctx.close();
  }
});

test('on show, the recap has its key points open and no empty foot; what is left to do is still its button', { timeout: 25000 }, async () => {
  const { blocks } = results.quicksort.result.structuredContent.lesson;
  for (const [what, some, foot] of [['with a question left', blocks.filter((b) => b.type !== 'practice' && b.type !== 'code'), true], ['with nothing left', blocks.filter((b) => b.type === 'note').slice(0, 1), false]]) {
    const { ctx, page } = await onShow('quicksort', { blocks: some });
    try {
      await page.locator('#chips [data-step="recap"]').click();
      if (!foot) await page.locator(`#chips [data-step="${some[0].id}"]`).click().then(() => primary(page).click());
      const recap = now(page);
      await recap.getByRole('heading', { name: 'Recap' }).waitFor();
      assert.ok(await recap.locator('.key-points li').first().isVisible(), what);
      assert.equal(await recap.locator('.explain-back').count(), 0);
      assert.equal(await recap.locator('.acts').isVisible(), foot, what);
      assert.doesNotMatch(await said(page), NEEDS_CLAUDE, what);
    } finally {
      await ctx.close();
    }
  }
});

test('on show, a lesson that can’t be shown says so and offers nothing', { timeout: 25000 }, async () => {
  const { ctx, page } = await onShow('quicksort', { blocks: [] });
  try {
    await page.getByRole('heading', { name: 'This lesson can’t be shown' }).waitFor();
    assert.doesNotMatch(await said(page), NEEDS_CLAUDE);
    assert.equal(await page.locator('#retry').isVisible(), false);
  } finally {
    await ctx.close();
  }
});

test('in a frame as tall as the lesson nothing sticks by itself, and the style is still the student’s', { timeout: 25000 }, async () => {
  const { ctx, page } = await onShow('quicksort', {}, { viewport: { width: 820, height: 500 } }, 'data-frame="tall"');
  try {
    await page.evaluate(() => localStorage.setItem('learn-settings', JSON.stringify({ style: 'paper' })));
    await page.reload();
    await page.waitForSelector('html[data-ready]');
    assert.deepEqual(await page.evaluate(() => { const { display, style } = document.documentElement.dataset; return [display, style]; }), ['inline', 'paper']);
    assert.equal(await now(page).locator('.acts').evaluate((acts) => getComputedStyle(acts).position), 'relative');
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('body *')].filter((one) => getComputedStyle(one).position === 'sticky').map((one) => one.className)), []);
    await page.locator('#settings-btn').click();
    await page.getByRole('radio', { name: 'Bold' }).check();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.style), 'bold');
  } finally {
    await ctx.close();
  }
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
async function showing(blocks, { level = 'intermediate', theme, ...size } = {}) {
  const { problems } = readLesson({ ...results.quicksort.result.structuredContent.lesson, level, blocks: blocks.map((b) => ({ summary: 'Short.', sources: [1], ...b })) }, results.quicksort.result.structuredContent);
  assert.deepEqual(problems, []);
  const host = await openHost({ openLinks: {}, message: { text: {} } }, theme && { displayMode: 'inline', availableDisplayModes: ['inline'], ...claude(theme) }, { width: 760, ...size });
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
    for (const [wrong, words] of [['None is left.', 'The answer is “One is left.”'], ['None', 'The answer is “One”.']]) {
      await now(frame).locator('.opt', { hasText: wrong }).click();
      await primary(frame).click();
      await now(frame).getByRole('button', { name: 'Show solution' }).click();
      const said = await until(() => now(frame).locator('.band').allTextContents().then((all) => all.join(' ')), (t) => t.includes('The answer is'), 'the solution');
      assert.ok(said.includes(words) && !/\.”?[.:]/.test(said), said);
      await primary(frame).click();
    }
  } finally {
    await tab.close();
  }
});

test('a worked solution that ends with the answer is not followed by it once more; one that does not is', { timeout: 60000 }, async () => {
  const q = 'What does this program print? Type the numbers in the order it prints them.\n```\ndef jump(n):\n    if n < 20:\n        print(n)\n        jump(n * 2)\n        print(n)\n\njump(3)\n```';
  const row = (last) => ({ kind: 'text', q, accept: ['3 6 12 12 6 3'], solution: ['On the way in it prints 3, 6 and 12.', last] });
  const count = { kind: 'number', q: 'How many lines does it print?', answer: 6, unit: 'lines', solution: ['Three calls print two lines each: 3 × 2 = 6.'] };
  const { tab, frame } = await showing([{ type: 'practice', id: 'p', title: 'Jumps', problems: [row('So the program prints 3 6 12 12 6 3.'), row('On the way back it prints 12, 6 and 3.'), count] }]);
  try {
    for (const after of ['', 'The answer is 3 6 12 12 6 3.', '']) {
      await now(frame).locator('.answer').fill('1');
      await primary(frame).click();
      await now(frame).getByRole('button', { name: 'Show solution' }).click();
      const solution = now(frame).locator('.comment.hint');
      await solution.waitFor();
      assert.equal((await solution.locator(':scope > p:not(.band-h)').allTextContents()).join(' '), after);
      if (SHOTS && !after) await tab.screenshot({ path: `${SHOTS}/solution-says-answer.png` });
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
    await now(frame).getByText('Notes on the wrong answers').click();
    assert.deepEqual(await now(frame).locator('.band details li').allInnerTexts(), ['It goes 2, 4, 6...\nIt stops.', 'At 10 a.m.\nNo clock here.', 'None is left.\nOne is.']);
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

test('after a hint and then a right answer, the hint is gone: only “Correct” stands there, with why', { timeout: 60000 }, async () => {
  const problem = { kind: 'number', q: 'What is 4 times 5?', answer: 20, hint: 'Start with 2 times 5.', solution: ['4 times 5 is 20.'] };
  const { tab, frame } = await showing([{ type: 'practice', id: 'sums', title: 'Sums', problems: [problem] }]);
  try {
    const heads = () => now(frame).locator('.band-h').allTextContents();
    await now(frame).locator('.answer').fill('9');
    await press(frame);
    await now(frame).getByRole('button', { name: 'Need a hint?' }).click();
    assert.deepEqual(await heads(), ['Not quite', 'Hint']);
    await now(frame).locator('.answer').fill('20');
    await press(frame);
    assert.deepEqual(await heads(), ['Correct']);
  } finally {
    await tab.close();
  }
});

// Types into each problem in turn: what is typed, the head of what the page says of it (null: it asks again) and the words under it.
async function typing(problems, said, ...others) {
  const { tab, frame } = await showing([{ type: 'practice', id: 'words', title: 'Words', problems }, ...others]);
  try {
    const card = now(frame);
    for (const tries of said) {
      for (const [typed, head, why = ''] of tries) {
        await card.locator('.answer').fill(typed);
        const off = (await primary(frame).getAttribute('aria-disabled')) === 'true';
        assert.equal(off, head === null, typed);
        if (off) assert.ok((await card.locator('.acts').innerText()).includes(why), typed);
        else {
          await press(frame);
          const comment = card.locator('.comment').first();
          assert.equal(await comment.locator('.band-h').textContent(), head, typed);
          const words = (await comment.locator('p:not(.band-h)').allTextContents()).join(' ').replace(/ ?The worked solution is there when you want it\.| ?This problem comes back at the end\./g, '');
          if (head !== 'Correct') assert.equal(words.trim(), why, typed);
        }
      }
      if (tries !== said.at(-1)) await press(frame);
    }
  } finally {
    await tab.close();
  }
}

test('what is typed another way than the lesson has it is right all the same, or gets the reason written for it; a slip of spelling and another unit are named', { timeout: 60000 }, async () => {
  const solution = ['The steps.'];
  const problems = [
    { kind: 'text', q: 'What breaks away from the carbon? Type its name or formula.', accept: ['water', 'H2O'], wrong: [{ answer: 'OH⁻', why: 'It leaves as water.' }], solution },
    { kind: 'text', q: 'Which kind of cell made the myelin in the brain?', accept: ['oligodendrocytes', 'oligodendroglial cells'], wrong: [{ answer: 'glial cells', why: 'True, but too wide.' }], solution },
    { kind: 'number', q: 'At most how many action potentials per second can it fire?', answer: 500, unit: 'action potentials per second', wrong: [{ answer: 2000, why: 'That is 1000 × 2.' }], solution },
    { kind: 'number', q: 'Work out the margin of error.', answer: 0.047, tolerance: 0.0006, solution },
  ];
  const said = [
    [['HO-', 'Not quite', 'It leaves as water.'], ['water, OH-', 'Not quite', ''], ['water, H2O', 'Correct']],
    [['glial cell', 'Not quite', 'True, but too wide.'], ['oligodendrocite', 'Not quite', 'This is one or two letters away from an answer that counts. Is it the spelling, or another word?'], ['oligodendroglial cell', 'Correct']],
    [['500 per minute', null, 'Type just the number, in action potentials per second'], ['500 ms', null, 'Type just the number, in action potentials per second'], ['at most 2000', 'Not quite', 'That is 1000 × 2.'], ['at most 500 s^-1', 'Correct']],
    [['±0.074', 'Not quite', ''], ['±0.047', 'Correct']],
  ];
  await typing(problems, said);
});

test('a unit of several parts, and the rate the question names, are read as they are meant; another one is asked again, and “at most” only passes where it is asked for', { timeout: 60000 }, async () => {
  const solution = ['The steps.'];
  await typing(
    [
      { kind: 'number', q: 'What is the gas constant?', answer: 8.314, unit: 'J K⁻¹ mol⁻¹', solution },
      { kind: 'number', q: 'What is the rate constant?', answer: 0.3, unit: 'M⁻¹ s⁻¹', solution },
      { kind: 'number', q: 'A shop sells 40 cups an hour at $3. How much does it take in an hour, in dollars?', answer: 120, solution },
      { kind: 'number', q: 'What does the flat cost?', answer: 900, unit: '$ per month', solution },
      { kind: 'number', q: 'How many minutes a day does she practise?', answer: 30, solution },
      { kind: 'number', q: 'What is the smallest sample that keeps the margin of error at most 0.03, with p = 0.5 and z* = 1.96?', answer: 1068, solution },
    ],
    [
      [['8.314 kJ K^-1 mol^-1', null, 'Type just the number, in J K⁻¹ mol⁻¹'], ['8.314 mol^-1', null, 'Type just the number, in J K⁻¹ mol⁻¹'], ['8.314 J/mol/K', 'Correct']],
      [['0.3 s^-1', null, 'Type just the number, in M⁻¹ s⁻¹'], ['0.3 L mol^-1 s^-1', 'Correct']],
      [['$120 a day', null, 'Type just the number, in the unit asked for'], ['$120 an hour', 'Correct']],
      [['$900 per week', null, 'Type just the number, in $ per month'], ['$900 per month', 'Correct']],
      [['30 minutes a week', null, 'Type just the number, in the unit asked for'], ['30 minutes', 'Correct']],
      [['at most 1068', null, 'Type just the number'], ['at least 1068', 'Correct']],
    ],
  );
});

test('in a lesson on a language or on code, a word is wrong without its s, wherever in the lesson that shows', { timeout: 90000 }, async () => {
  const solution = ['The steps.'];
  const problems = [
    { kind: 'text', q: 'What does Lea ask for at the counter?', accept: ['tortillas grandes'], solution },
    { kind: 'text', q: 'What has the Counter in it?', accept: ['collections'], solution },
  ];
  const wrong = [[['tortillas grande', 'Not quite', ''], ['tortillas grandes', 'Correct']], [['collection', 'Not quite', ''], ['collections', 'Correct']]];
  const note = (text) => ({ type: 'note', id: 'read', title: 'Read', text });
  await typing(problems, wrong, note('They say “grandes” in Spanish.'));
  await typing(problems, wrong, { type: 'code', id: 'run', title: 'Run', language: 'python', task: 'run', prompt: 'Run it.', code: 'print(1)' });
  await typing([{ ...problems[1], q: 'What are many of them together called?' }], [[['collection', 'Correct']]], note('They are kept in one place.'));
});

test('a number box takes one number, with its own unit or none; anything else is asked for again, and is no try', { timeout: 60000 }, async () => {
  const problem = { kind: 'number', q: 'A tank is 5 metres long, 2 metres wide and 2 metres deep. How much does it hold?', answer: 20, unit: 'cubic metres', solution: ['5 × 2 × 2 = 20.'] };
  const { tab, frame } = await showing([{ type: 'practice', id: 'tank', title: 'The tank', problems: [problem] }]);
  try {
    const why = () => now(frame).locator('.acts').innerText();
    for (const [typed, says] of [['20 metres', 'Type just the number, in cubic metres'], ['at least 20', 'Type just the number'], ['20 or 21', 'Type one number, like 2.5'], ['5 × 4', 'Type one number, like 2.5'], ['twenty or so', 'Type one number, like 2.5'], ['20k', 'Type one number, like 2.5']]) {
      await now(frame).locator('.answer').fill(typed);
      assert.equal(await primary(frame).getAttribute('aria-disabled'), 'true', typed);
      assert.ok((await why()).includes(says), typed);
      await now(frame).locator('.answer').press('Enter');
      assert.equal(await now(frame).locator('.band-h').count(), 0, `${typed}: nothing is marked`);
    }
    await now(frame).locator('.answer').fill('20 m³');
    await press(frame);
    assert.deepEqual(await now(frame).locator('.band-h').allTextContents(), ['Correct']);
  } finally {
    await tab.close();
  }
});

test('a shape drawn inside one of solid ink shows, in whatever order the lesson has them, and so it does in a question on its parts', { timeout: 60000 }, async () => {
  const cell = {
    type: 'diagram', id: 'cell', title: 'A cell', view: [200, 120],
    shapes: [
      { kind: 'circle', id: 'ring', at: [60, 60], r: 14 }, { kind: 'circle', id: 'seed', at: [150, 60], r: 12, style: 'filled' }, { kind: 'path', id: 'thread', points: [[90, 30], [120, 90]] },
      { kind: 'path', id: 'string', points: [[40, 60], [80, 60]] }, { kind: 'arrow', id: 'way', points: [[60, 90], [95, 90]] },
      { kind: 'ellipse', id: 'body', at: [100, 60], r: [95, 55], style: 'filled' },
    ],
    labels: [{ on: 'ring', text: 'ring' }, { on: 'seed', text: 'seed' }, { on: 'thread', text: 'thread' }, { on: 'body', text: 'body' }],
  };
  const ask = { type: 'quiz', id: 'parts', title: 'Its parts', questions: [{ kind: 'label', q: 'Name the parts.', diagram: 'cell', targets: ['ring', 'seed', 'thread', 'body'] }] };
  for (const theme of ['light', 'dark']) {
    const { tab, frame } = await showing([cell, ask], { theme });
    try {
      for (const step of ['the drawing', 'the question']) {
        const drawing = now(frame).locator('.doodle');
        await drawing.scrollIntoViewIfNeeded();
        if (SHOTS) await tab.screenshot({ path: `${SHOTS}/in-ink-${theme}-${step === 'the drawing' ? 'drawing' : 'question'}.png` });
        // How much of the pixels in each shape's box are paper and how much ink, with the labels away.
        await drawing.evaluate((svg) => svg.querySelectorAll('.label').forEach((l) => (l.style.visibility = 'hidden')));
        // The line that runs through the ring is whole, though the ring comes with its patch, and so is the arrow's head: no
        // patch lies on another shape's ink, and one is under each line of the head.
        const under = await drawing.evaluate((svg) => {
          const all = [...svg.querySelectorAll('.patch, [data-shape]')].map((e) => (e.matches('.patch') ? 'patch' : e.dataset.shape));
          return all;
        });
        assert.deepEqual([under[0], under.filter((e) => e === 'patch').length, under.lastIndexOf('patch')], ['body', 7, 7], under.join(' '));
        for (const id of ['ring', 'seed', 'thread', 'string']) {
          const [paper, ink] = await shares(tab, drawing.locator(`[data-shape="${id}"] .line`).first(), theme);
          assert.ok(paper > 0.08 && ink > 0.08, `${theme}, ${step}: ${id} is ${Math.round(paper * 100)}% paper and ${Math.round(ink * 100)}% ink`);
        }
        if (step === 'the drawing') await primary(frame).click();
      }
    } finally {
      await tab.close();
    }
  }
});
// The share of light and of dark pixels in a part's box, as the look has paper and ink.
async function shares(tab, part, theme) {
  const box = await part.boundingBox();
  const shot = (await tab.screenshot({ clip: { x: box.x - 3, y: box.y - 3, width: box.width + 6, height: box.height + 6 } })).toString('base64');
  const [light, dark] = await tab.evaluate(async (data) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const ctx = Object.assign(document.createElement('canvas'), { width: bitmap.width, height: bitmap.height }).getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    const { data: px } = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    let [up, down] = [0, 0];
    for (let i = 0; i < px.length; i += 4) px[i + 1] > 128 ? up++ : down++;
    return [up / (up + down), down / (up + down)];
  }, shot);
  return theme === 'light' ? [light, dark] : [dark, light];
}
