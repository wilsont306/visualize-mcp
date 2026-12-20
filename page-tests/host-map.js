// node --test page-tests/host-map.js
//
// The lesson shows its structure: a "Next" line under the open card, a heading that names each step, the steps as a
// list to jump from (on the opening card and behind the bar's Steps button), a bar of segments on a phone, and a test
// path that goes from check to check.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, openHost as open, until, now, label, press, opened, shoot, at } from './harness.js';

useHost();

// The stand-in host, failing fast when something the test waits for never shows.
async function openHost(...args) {
  const host = await open(...args);
  host.tab.setDefaultTimeout(10000);
  return host;
}

// The frame's width, as a chat column or a phone would give it.
const width = (tab, px) => tab.evaluate((w) => (document.getElementById('f').style.width = `${w}px`), px);
const withLesson = (lesson) => ({ ...results.quicksort.result, structuredContent: { ...results.quicksort.result.structuredContent, lesson } });
// The Next line under the open card, as shown (null when it is not).
const nextLine = (frame) =>
  frame.evaluate(() => (document.getElementById('next').offsetParent === null ? null : document.getElementById('next-text').textContent));
// A list's rows as the student reads them: the mark, the number, the name and how it went.
const rows = (frame, list) =>
  frame.locator(`${list} button`).evaluateAll((all) =>
    all.map((b) => ({
      mark: b.querySelector('.mk')?.className.replace(/^mk\s*/, '') ?? null,
      n: b.querySelector('.n')?.textContent ?? '',
      name: b.querySelector('.t').textContent,
      said: b.querySelector('.o')?.textContent ?? '',
      here: b.getAttribute('aria-current') === 'step',
    })),
  );
// Each chip's state, as its class says ('' for the step you are on).
const chips = (frame) => frame.locator('.chip').evaluateAll((all) => all.map((c) => c.className.replace(/^chip\s*/, '')));
const kind = (frame) => now(frame).locator('.kind').evaluate((k) => k.textContent.replace(/\s+/g, ' ').trim());
// Answers the open question wrong twice: not quite, then the answer shown.
async function missTwice(frame, q) {
  const wrong = q.answer === 0 ? 1 : 0;
  await now(frame).locator('.opt').nth(wrong).click();
  await now(frame).getByRole('button', { name: 'Sure', exact: true }).click();
  assert.equal(await label(frame), 'Try again');
  await press(frame);
  await now(frame).locator('.opt').nth(wrong).click();
  await press(frame);
  assert.match(await now(frame).locator('.band').textContent(), /The answer is/);
}

test('every step has a heading that names it, unless the label above it says the same', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const lesson = structuredClone(results.quicksort.result.structuredContent.lesson);
    for (const b of lesson.blocks) delete b.title;
    lesson.blocks.find((b) => b.type === 'note').text = 'Pick a pivot (here, the last item), move everything smaller than it to its left, and put the pivot just after them.';
    lesson.blocks.find((b) => b.type === 'compare').title = 'Compare';
    await bridge.sendToolResult(withLesson(lesson));
    await opened(frame);
    await press(frame);
    const shown = [];
    for (const k of lesson.blocks.keys()) {
      if (k) await frame.locator('.chip').nth(k + 1).click();
      shown.push(
        await now(frame).evaluate((open) => ({ label: open.querySelector('.kind').firstChild.textContent, h2: open.querySelector('h2')?.textContent ?? null })),
      );
    }
    assert.deepEqual(shown, [
      { label: 'Read', h2: 'Pick a pivot' },
      { label: 'Watch it run', h2: null },
      { label: 'Compare', h2: null },
      { label: 'Check yourself', h2: 'Quiz' },
      { label: 'Work it out', h2: 'Practice' },
    ]);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});
