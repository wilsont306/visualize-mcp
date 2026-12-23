// node --test page-tests/host-outline.js
//
// The steps on the side, like a document's outline, laid out by the frame's width. At 1050px and wider the outline is
// open beside the cards: a row a step, with its number, its name, a line that says what it is for, and its mark. From
// 600px it is folded to a strip of numbers, which opens beside the card where the outline has its 352px and the card
// keeps 520px (920px and wider in the chat), and over the card where they can't. Under 600px a thin bar of segments
// opens the same rows in place of the card. Folded, the outline never makes the frame taller than the open card needs;
// open in the chat, it makes the frame as tall as its rows need, up to 640px. A step's line is the lesson's own summary
// of the block, or one the page makes up from what the block has. Under it, a row of the outline says how its step went
// where there is a result to tell; a phone's list and the opening card's say it for every step, beside the name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, client, load, browser, openHost as open, until, now, label, press, opened, shoot, at, setWidth, SHOTS } from './harness.js';

useHost();

// The stand-in host, failing fast when something the test waits for never shows.
async function openHost(...args) {
  const host = await open(...args);
  host.tab.setDefaultTimeout(10000);
  return host;
}

const CAPS = { updateModelContext: { text: {} } };
const INLINE = { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'] };
// Claude's side panel and its full screen both report fullscreen; only the frame's size tells them apart.
const FILLED = { displayMode: 'fullscreen', availableDisplayModes: ['inline', 'fullscreen'] };
// Claude's own colours, as it passes them to a view (the colour tokens in its design guidelines), and the colour of
// the chat behind the frame, for the screenshots.
const CLAUDE = {
  dark: {
    chat: '#262624',
    context: { theme: 'dark', styles: { variables: { '--color-background-primary': '#30302E', '--color-background-secondary': '#262624', '--color-text-primary': '#FAF9F5', '--color-text-secondary': '#C2C0B6', '--color-border-primary': 'rgba(222, 220, 209, 0.4)', '--color-border-tertiary': 'rgba(222, 220, 209, 0.15)', '--color-ring-primary': 'rgba(250, 249, 245, 0.7)' } } },
  },
  light: {
    chat: '#FAF9F5',
    context: { theme: 'light', styles: { variables: { '--color-background-primary': '#FFFFFF', '--color-background-secondary': '#F5F4ED', '--color-text-primary': '#141413', '--color-text-secondary': '#3D3D3A', '--color-border-primary': 'rgba(31, 30, 29, 0.4)', '--color-border-tertiary': 'rgba(31, 30, 29, 0.15)', '--color-ring-primary': 'rgba(20, 20, 19, 0.7)' } } },
  },
};
// A chat in Claude's look around the frame: its colour, and its light or dark scheme (a frame whose scheme matches its
// page's stays see-through, as it does in Claude).
const inChat = (tab, look) =>
  tab.evaluate(([bg, scheme]) => {
    document.body.style.background = bg;
    document.documentElement.style.colorScheme = scheme;
  }, [CLAUDE[look].chat, look]);
const teach = async (bridge, name) => {
  await bridge.sendToolInput({ arguments: results[name].args });
  await bridge.sendToolResult(results[name].result);
};
const withLesson = (name, lesson) => ({ ...results[name].result, structuredContent: { ...results[name].result.structuredContent, lesson } });
// The window the chat is in. Where the view fills it (full screen, a side panel), the host gives the frame its height.
const windowed = async ({ tab, setContext }, size) => {
  await tab.setViewportSize(size);
  setContext({});
  await until(async () => (await tab.locator('#f').boundingBox()).height, (h) => h === size.height, 'the frame to fill the window');
};

// The outline as it shows: how it is laid out, where its box and the open card are, and its numbers and rows as the
// student reads them. A row's summary, its "said" (where it is on the path, and how its step went) and its mark are
// what the row shows of them: null where it shows none. saidAt: beside the name, on its first line, or under it; cut:
// a "said" that is not shown whole. ring: how the number is coloured, and ringed: whether it has a ring at all. clear:
// no line of the row's words runs into its mark.
const outline = (frame) =>
  frame.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    const shows = (e) => Boolean(e) && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    const box = (e) => {
      if (!shows(e)) return null;
      const r = e.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    };
    const text = (e) => (shows(e) ? e.innerText : null);
    const row = (b) => {
      const [n, t, s, o, mk] = ['.n', '.t', '.s', '.o', '.mk'].map((part) => b.querySelector(part));
      const r = (e) => e.getBoundingClientRect();
      const firstLine = r(t).top + parseFloat(getComputedStyle(t).lineHeight);
      const icon = shows(mk) ? r(mk.querySelector('svg')) : null;
      const lines = [t, s, o].filter(shows).flatMap((e) => {
        const words = document.createRange();
        words.selectNodeContents(e);
        return [...words.getClientRects()];
      });
      return {
        n: n.textContent,
        name: t.textContent,
        summary: text(s),
        summaryUnder: shows(s) ? r(s).top >= r(t).bottom - 0.5 : null,
        said: text(o),
        saidAt: !shows(o) ? null : r(o).left >= r(t).right - 0.5 && r(o).top < firstLine ? 'beside' : r(o).top >= r(t).bottom - 0.5 ? 'under' : 'elsewhere',
        cut: shows(o) && o.scrollHeight > o.clientHeight + 1,
        mark: shows(mk) ? mk.className.replace(/^mk\s*/, '') : null,
        clear: !icon || lines.every((l) => l.right <= icon.left + 1 || l.left >= icon.right - 1 || l.bottom <= icon.top + 1 || l.top >= icon.bottom - 1),
        ring: n.className.replace(/^n\s*/, ''),
        ringed: parseFloat(getComputedStyle(n).borderTopWidth) > 0,
        here: b.getAttribute('aria-current') === 'step',
        called: b.getAttribute('aria-label'),
        tip: b.title,
      };
    };
    return {
      mode: $('nb').dataset.outline ?? null,
      open: $('map-btn').getAttribute('aria-expanded') === 'true',
      box: box($('ol-box')),
      card: box(document.querySelector('.step[data-state="now"] .cell')),
      strip: shows($('chips')),
      list: shows($('step-map')),
      bar: { segments: shows($('segs')), back: shows($('prev')), on: shows($('onward')) },
      next: text($('next'))?.replace(/\s+/g, ' ').trim() ?? null,
      chips: [...document.querySelectorAll('#chips .chip')].map((c) => c.className.replace(/^chip\s*/, '') || 'now'),
      rows: [...document.querySelectorAll('#map-list .map-row')].map(row),
    };
  });
const toggle = (frame) => frame.locator('#map-btn');
const row = (frame, k) => frame.locator('#map-list .map-row').nth(k);
// The narrowest chat where the outline opens beside the card: its 352px, the gap, a 520px card and the page's margins.
const BESIDE = 920;
// To step k (0 is the goal), as a student would: its row where the outline is open, else its number in the strip, else
// (a number the strip leaves out, in a chat) its row in the outline, opened for it.
async function goTo(frame, k) {
  if (await frame.locator('#step-map').isVisible()) return row(frame, k).click();
  const chip = frame.locator('#chips .chip').nth(k);
  if (await chip.isVisible()) return chip.click();
  await toggle(frame).click();
  await row(frame, k).click();
}
// The height the page last asked the host for, once it is what the open card needs and no more: the foot of the card
// (or of the Next line under it, where that shows) plus the page's own padding below.
const fitted = (frame, seen) =>
  until(
    async () => ({
      asked: seen.sizes.at(-1),
      needs: await frame.evaluate(() => {
        const parts = [document.querySelector('.step[data-state="now"]'), document.getElementById('next')].filter((e) => e.getClientRects().length);
        return Math.ceil(Math.max(...parts.map((e) => e.getBoundingClientRect().bottom)) + scrollY + parseFloat(getComputedStyle(document.getElementById('nb')).paddingBottom));
      }),
    }),
    ({ asked, needs }) => Math.abs(asked - needs) <= 2,
    'the frame to be as tall as the open card needs, and no taller',
  );
// Whether a part of the outline is wholly in sight in the box that scrolls it: inside the box, and clear of the fade at
// an end where the box fades out.
const inView = (frame, part, scroller) =>
  frame.evaluate(([p, s]) => {
    const box = document.querySelector(s);
    const r = document.querySelector(p).getBoundingClientRect();
    const b = box.getBoundingClientRect();
    const fade = (end) => parseFloat(getComputedStyle(box).getPropertyValue(end)) || 0;
    return r.top >= b.top + fade('--above') - 0.5 && r.bottom <= b.bottom - fade('--below') + 0.5;
  }, [part, scroller]);
// Where the strip's numbers or the list's rows fade out, to show there is more to scroll to: the height of the fade at
// the top and at the bottom of the box, as its style has it.
const fades = (frame, scroller) =>
  frame.evaluate((s) => {
    const style = getComputedStyle(document.querySelector(s));
    return { above: style.getPropertyValue('--above').trim() !== '0px', below: style.getPropertyValue('--below').trim() !== '0px', mask: style.maskImage !== 'none' };
  }, scroller);

test('at 1200px the outline is open with a summary on every row, the card keeps its width, and a row opens its step', { timeout: 90000 }, async () => {
  for (const look of ['dark', 'light']) {
    const host = await openHost(CAPS, { ...FILLED, ...CLAUDE[look].context }, { width: 1200 });
    const { tab, frame, bridge, seen } = host;
    try {
      await windowed(host, { width: 1200, height: 800 });
      await inChat(tab, look);
      const { lesson } = results.quicksort.result.structuredContent;
      await teach(bridge, 'quicksort');
      await opened(frame);
      // The opening card has no outline yet; its card is as wide as the cards will stay.
      const before = await outline(frame);
      assert.equal(before.mode, null, 'no outline on the opening card');
      assert.equal(before.box, null);
      await press(frame);
      const o = await outline(frame);
      assert.equal(o.mode, 'side', 'open beside the card, without being asked');
      assert.equal(o.open, true);
      assert.ok(!o.strip && o.list, 'the rows, not the strip of numbers');
      assert.ok(Math.abs(o.card.width - before.card.width) < 1, `the card keeps its width: ${o.card.width}px, was ${before.card.width}px`);
      assert.ok(Math.abs(o.box.width - 352) < 1, `the outline is 352px wide: ${o.box.width}px`);
      assert.ok(o.box.right < o.card.left, 'beside the card, not over it');
      // A row a step: its number in a ring, its name, and the lesson's own line for it.
      assert.deepEqual(o.rows.map((r) => r.n), ['', ...lesson.blocks.map((_, k) => String(k + 1)), '']);
      assert.deepEqual(o.rows.map((r) => r.name), ['Goal', ...lesson.blocks.map((b) => b.title), 'Recap']);
      assert.deepEqual(o.rows.map((r) => r.summary), ['What you will be able to do', ...lesson.blocks.map((b) => b.summary), 'Say it in your own words, and see what to go over']);
      // The open outline says where you are and where Continue goes, so the Next line is not shown.
      assert.deepEqual(o.rows.map((r) => r.said), [null, 'you are here', 'next', null, null, null, null]);
      assert.equal(o.next, null, 'no Next line beside an open outline');
      assert.deepEqual(o.rows.map((r) => r.here), o.rows.map((_, k) => k === 1));

      // Some results: step 2 walked past, step 3 answered wrong.
      await press(frame);
      await press(frame);
      assert.equal(await at(frame), 'step-check');
      // A letter pressed on the outline is not an answer to the card's question.
      await row(frame, 3).press('b');
      assert.equal(await now(frame).locator('.opt input:checked').count(), 0, 'a letter on a row picks no answer');
      await now(frame).locator('.opt').nth(1).click();
      await now(frame).getByRole('button', { name: 'Think so', exact: true }).click();
      // A row opens its step, and the outline stays.
      await row(frame, 4).click();
      assert.equal(await at(frame), 'step-vs');
      const walked = await outline(frame);
      assert.equal(walked.mode, 'side', 'still open');
      assert.deepEqual(walked.rows.map((r) => r.ring), ['ok', 'ok', 'todo', 'miss', 'now', 'todo', 'todo'], 'each ring coloured by how its step went');
      assert.deepEqual(walked.rows.map((r) => r.mark), ['ok', 'ok', null, 'miss', null, null, null], 'a mark at the end of each row whose step has one');
      assert.ok(walked.rows.every((r) => r.clear), 'level with the name, and clear of the row’s words');
      // The question that was missed says how it went, in words, under its summary.
      assert.deepEqual(walked.rows.map((r) => r.said), [null, null, null, '0 of 1 right first time · 1 back in Review', 'you are here', 'next', null]);
      assert.deepEqual(walked.rows.map((r) => r.saidAt), [null, null, null, 'under', 'under', 'under', null]);
      assert.ok(walked.rows.every((r) => !r.cut), 'none of it cut off');
      assert.ok(walked.rows.every((r) => r.summary), 'and every row still has its summary');
      // It is in the row's name too, for a screen reader, and under the pointer. A step with nothing marked in it (the
      // idea read, the run walked past) says how it went only there: its row leaves that to the mark.
      assert.equal(walked.rows[3].called, `3. ${lesson.blocks[2].title}, not quite, 0 of 1 right first time · 1 back in Review`, 'how it went is in the row’s name');
      assert.match(walked.rows[3].tip, /0 of 1 right first time/, 'and under the pointer');
      assert.equal(walked.rows[1].called, `1. ${lesson.blocks[0].title}, done, read`);
      assert.match(walked.rows[1].tip, / · read$/);
      assert.equal(walked.rows[2].called, `2. ${lesson.blocks[1].title}, not run yet`);
      assert.equal(await frame.evaluate(() => document.documentElement.scrollHeight <= innerHeight), true, 'the outline does not make the page taller than the frame');
      if (look === 'dark') await shoot(tab, frame, 'outline');
      else await shoot(tab, frame, 'outline-light');

      // Its button folds it to the strip, and the Next line is back; the same button opens it again.
      await toggle(frame).click();
      const folded = await outline(frame);
      assert.equal(folded.mode, 'strip');
      assert.ok(folded.strip && !folded.list);
      assert.equal(folded.next, `Next 5 ${lesson.blocks[4].title}`);
      assert.ok(Math.abs(folded.card.width - before.card.width) < 1, 'the card keeps its width beside the strip too');
      assert.equal(await frame.evaluate(() => document.activeElement.id), 'map-btn', 'the keyboard stays on the button');
      await toggle(frame).click();
      assert.equal((await outline(frame)).mode, 'side');
      // By keyboard, the row of the step you are on is next after the button (the rows are one Tab stop: the arrows
      // move between them), and its focus ring shows whole inside the list; so does the first row's, after Home.
      await toggle(frame).focus();
      await tab.keyboard.press('Tab');
      const ring = (which) =>
        frame.evaluate((sel) => {
          const on = document.activeElement;
          const list = document.getElementById('step-map').getBoundingClientRect();
          const r = on.getBoundingClientRect();
          const s = getComputedStyle(on);
          const out = parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset);
          return { row: on.matches(sel), visible: on.matches(':focus-visible'), room: Math.min(r.top - list.top, list.bottom - r.bottom, r.left - list.left, list.right - r.right) - out };
        }, which);
      for (const [which, k] of [['#map-list .map-row[aria-current="step"]', null], ['#map-list li:first-child .map-row', 'Home']]) {
        if (k) await tab.keyboard.press(k);
        const on = await ring(which);
        assert.ok(on.row && on.visible, JSON.stringify(on));
        assert.ok(on.room >= 0, `the ring is not cut off by the list: ${JSON.stringify(on)}`);
      }
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('at 760px inline it is folded to a strip of numbers, and opens over the card with every name and summary; where the card keeps 520px it opens beside it, and the choice is kept', { timeout: 120000 }, async () => {
  for (const look of ['dark', 'light']) {
    const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE[look].context });
    try {
      await tab.setViewportSize({ width: 1280, height: 1000 });
      await inChat(tab, look);
      const { lesson } = results.quicksort.result.structuredContent;
      const n = lesson.blocks.length + 2;
      await teach(bridge, 'quicksort');
      await opened(frame);
      await press(frame);
      await press(frame);
      await press(frame);
      await now(frame).locator('.opt').nth(1).click();
      await now(frame).getByRole('button', { name: 'Think so', exact: true }).click();
      await frame.locator('.chip').nth(4).click();
      assert.equal(await at(frame), 'step-vs');

      // Folded: the numbers, coloured by how each step went, under the button that opens it.
      const folded = await outline(frame);
      assert.equal(folded.mode, 'strip');
      assert.equal(folded.open, false);
      assert.ok(folded.strip && !folded.list, 'the strip of numbers, not the rows');
      assert.deepEqual(folded.chips, ['ok', 'ok', 'todo', 'miss', 'now', 'todo', 'todo']);
      assert.equal(folded.chips.length, n);
      assert.ok(folded.box.width <= 48 && folded.box.right < folded.card.left, `a narrow strip beside the card: ${JSON.stringify(folded.box)}`);
      assert.equal(folded.next, `Next 5 ${lesson.blocks[4].title}`, 'the Next line in the card');
      assert.deepEqual(folded.bar, { segments: false, back: false, on: false }, 'no row of chips or arrows as well');
      assert.deepEqual(await fades(frame, '#chips'), { above: false, below: false, mask: true }, 'every number is in sight, so the strip does not fade out');
      await fitted(frame, seen);
      await shoot(tab, frame, look === 'dark' ? 'outline-chat' : 'outline-chat-light');

      // Opened: no room beside the card for the outline's 352px and a 520px card, so it opens over the card, with every
      // name and what each step is for. The card waits under it. The keyboard is on the step you are on.
      await toggle(frame).click();
      const o = await outline(frame);
      assert.equal(o.mode, 'over');
      assert.ok(o.open && o.list && !o.strip);
      assert.ok(Math.abs(o.box.width - 352) < 1 && o.box.right > o.card.left + 200, `the outline is over the card: ${JSON.stringify(o.box)}`);
      assert.equal(await frame.evaluate(() => document.getElementById('cards').inert), true, 'the card waits');
      assert.deepEqual(o.rows.map((r) => r.name), ['Goal', ...lesson.blocks.map((b) => b.title), 'Recap']);
      assert.deepEqual(o.rows.map((r) => r.summary).slice(1, -1), lesson.blocks.map((b) => b.summary), 'with room for what each step is for');
      // Under its name, the question that was missed still says how it went, and all of it shows.
      assert.deepEqual(o.rows.map((r) => r.said), [null, null, null, '0 of 1 right first time · 1 back in Review', 'you are here', 'next', null]);
      assert.ok(o.rows.every((r) => !r.cut), 'none of it cut off');
      assert.deepEqual(o.rows.map((r) => r.mark), ['ok', 'ok', null, 'miss', null, null, null]);
      assert.equal(await frame.evaluate(() => document.activeElement.getAttribute('aria-current')), 'step', 'focus on the step you are on');
      await until(async () => (await outline(frame)).box.bottom <= (await tab.locator('#f').boundingBox()).height, Boolean, 'the frame to hold the outline');
      await shoot(tab, frame, look === 'dark' ? 'outline-chat-open' : 'outline-chat-open-light');
      // A row opens its step and folds it.
      await row(frame, 1).click();
      assert.equal(await at(frame), 'step-idea');
      assert.equal((await outline(frame)).mode, 'strip');

      // A chat wide enough for both: the outline opens beside the card, which keeps 520px, and stays open from step to
      // step, by a row and by Continue.
      await setWidth(tab, frame, BESIDE);
      await toggle(frame).click();
      const beside = await outline(frame);
      assert.equal(beside.mode, 'side');
      assert.ok(beside.card.width >= 520 && beside.box.right < beside.card.left, `beside the card, which is ${beside.card.width}px wide`);
      assert.ok(beside.rows.every((r) => r.summary), 'with what each step is for');
      await row(frame, 1).click();
      assert.equal(await at(frame), 'step-idea');
      assert.equal((await outline(frame)).mode, 'side');
      await press(frame);
      assert.equal(await at(frame), 'step-run');
      assert.equal((await outline(frame)).mode, 'side');
      // And when the lesson opens again.
      await bridge.sendToolResult(results.quicksort.result);
      await until(() => at(frame), (id) => id === 'step-goal', 'the lesson to open again');
      assert.equal((await outline(frame)).mode, null);
      await press(frame);
      assert.equal((await outline(frame)).mode, 'side', 'open, as the student left it');
      // Folded is kept too.
      await toggle(frame).click();
      assert.equal((await outline(frame)).mode, 'strip');
      await press(frame);
      assert.equal((await outline(frame)).mode, 'strip');
      await bridge.sendToolResult(results.quicksort.result);
      await until(() => at(frame), (id) => id === 'step-goal', 'the lesson to open once more');
      await press(frame);
      assert.equal((await outline(frame)).mode, 'strip', 'folded, as the student left it');
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('at 620px, as in a side panel, the strip shows; the outline opens over the card, and a row, Esc or a press outside closes it', { timeout: 90000 }, async () => {
  const host = await openHost(CAPS, { ...FILLED, ...CLAUDE.dark.context }, { width: 620 });
  const { tab, frame, bridge, seen } = host;
  try {
    await windowed(host, { width: 800, height: 720 });
    await inChat(tab, 'dark');
    const { lesson } = results.quicksort.result.structuredContent;
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    await press(frame);
    const folded = await outline(frame);
    assert.equal(folded.mode, 'strip');
    assert.ok(folded.strip && !folded.list);
    // The card takes the room the strip leaves: the frame's width inside its scrollbar, less the page's padding (16px a
    // side), the strip's column (48px) and the gap (16px).
    const inside = await frame.evaluate(() => document.documentElement.clientWidth);
    assert.ok(folded.box.width <= 48, `a narrow strip: ${JSON.stringify(folded.box)}`);
    assert.ok(Math.abs(folded.card.width - (inside - 96)) <= 1, `the card beside the strip is ${folded.card.width}px wide, in a frame ${inside}px wide inside`);

    // Opened, the rows are over the card, which stays where it was and waits.
    await toggle(frame).click();
    const o = await outline(frame);
    assert.equal(o.mode, 'over');
    assert.ok(o.open && o.list);
    assert.deepEqual(o.card, folded.card, 'the card has not moved');
    assert.ok(o.box.left < o.card.left && o.box.right > o.card.left + 100, 'the outline is over the card');
    assert.ok(o.box.bottom <= 720, 'and inside the frame');
    assert.equal(await frame.evaluate(() => document.getElementById('cards').inert), true, 'the card waits');
    assert.equal(await frame.evaluate(() => document.activeElement.getAttribute('aria-current')), 'step', 'focus on the step you are on');
    assert.deepEqual(o.rows.map((r) => r.summary).slice(1, -1), lesson.blocks.map((b) => b.summary), 'with room for the summaries');
    assert.deepEqual(o.rows.map((r) => r.said), [null, null, 'you are here', 'next', null, null, null]);
    // A card's own colour behind the rows, so the step under them does not show through.
    const fill = await frame.evaluate(() => getComputedStyle(document.getElementById('ol-box')).backgroundColor);
    assert.ok((fill.match(/[\d.]+/g).map(Number)[3] ?? 1) >= 0.6, `the box is filled: ${fill}`);
    await shoot(tab, frame, 'outline-panel');

    // A row opens its step and closes the outline.
    await row(frame, 4).click();
    assert.equal(await at(frame), 'step-vs');
    const picked = await outline(frame);
    assert.equal(picked.mode, 'strip', 'closed once a step is picked');
    assert.equal(picked.open, false);
    assert.equal(await frame.evaluate(() => document.getElementById('cards').inert), false);

    // Esc closes it, and gives the keyboard back to the button.
    await toggle(frame).click();
    assert.equal((await outline(frame)).mode, 'over');
    await tab.keyboard.press('Escape');
    assert.equal((await outline(frame)).mode, 'strip');
    assert.equal(await frame.evaluate(() => document.activeElement.id), 'map-btn', 'focus back on the button');
    // So does the button itself.
    await toggle(frame).click();
    await toggle(frame).click();
    assert.equal((await outline(frame)).mode, 'strip', 'the same button closes it');
    // And a press on the card behind it, which does nothing else.
    await toggle(frame).click();
    const go = await now(frame).locator('[data-primary]').boundingBox();
    await tab.mouse.click(go.x + go.width / 2, go.y + go.height / 2);
    assert.equal((await outline(frame)).mode, 'strip', 'closed by a press outside it');
    assert.equal(await at(frame), 'step-vs', 'the press did not reach the card’s button');
    assert.equal(await label(frame), 'Continue');
    await press(frame);
    assert.equal(await at(frame), 'step-practice', 'the card works again');

    // Open over the card is for now: the lesson opens again with the strip.
    await toggle(frame).click();
    await bridge.sendToolResult(results.quicksort.result);
    await until(() => at(frame), (id) => id === 'step-goal', 'the lesson to open again');
    await press(frame);
    assert.equal((await outline(frame)).mode, 'strip');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('inline with no room beside the card, the frame grows to show an outline opened over it, and shrinks back', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen, setContext } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context }, { width: 717 });
  try {
    await teach(bridge, 'quicksort');
    await opened(frame);
    // The rows with the most to say: the question missed, one of the two problems right, and back on the comparison.
    for (const _ of [1, 2, 3]) await press(frame);
    await now(frame).locator('.opt').nth(1).click();
    await now(frame).getByRole('button', { name: 'Think so', exact: true }).click();
    await frame.locator('.chip').nth(5).click();
    await now(frame).locator('.answer').fill('15');
    await press(frame);
    await until(() => now(frame).locator('.band').textContent(), (t) => /^Correct/.test(t), 'practice marked right');
    await frame.locator('.chip').nth(4).click();
    const short = await fitted(frame, seen);
    await toggle(frame).click();
    const o = await outline(frame);
    assert.equal(o.mode, 'over', 'no room to push the card at 717px');
    assert.deepEqual(o.rows.map((r) => r.said), [null, null, null, '0 of 1 right first time · 1 back in Review', 'you are here', 'next · 1 of 2 tried · 1 right first time', null]);
    // The frame grows to give the rows room, and the whole box is inside it: nothing of it is clipped.
    const frameHeight = async () => (await tab.locator('#f').boundingBox()).height;
    await until(frameHeight, (h) => h >= short.asked + 40, 'the frame to grow for the outline');
    // Every row of this lesson shows, with nothing to scroll to, and the frame is no taller than the box needs.
    const hidden = () => frame.evaluate(() => document.getElementById('step-map').scrollHeight - document.getElementById('step-map').clientHeight);
    await until(hidden, (px) => px <= 1, 'the outline to show every row');
    const whole = await outline(frame);
    assert.equal(whole.rows.length, 7);
    assert.ok(whole.box.bottom <= (await frameHeight()), 'the outline is inside the frame');
    const under = (await frameHeight()) - whole.box.bottom;
    assert.ok(under <= 26, `the frame ends just under the box: ${under}px under it`);
    // The page sets the fade as it draws its next frame at the new height.
    await until(() => fades(frame, '#step-map'), (f) => !f.above && !f.below && f.mask, 'the list not to fade out, with every row in sight');
    assert.ok(await inView(frame, '#map-list [aria-current="step"]', '#step-map'), 'the step you are on is in view');
    // Here too the box has a card's own colour behind its rows, whatever the cards have where they sit in the chat.
    const fill = await frame.evaluate(() => getComputedStyle(document.getElementById('ol-box')).backgroundColor);
    assert.ok((fill.match(/[\d.]+/g).map(Number)[3] ?? 1) >= 0.6, `the box is filled: ${fill}`);
    await tab.keyboard.press('Escape');
    const back = await fitted(frame, seen);
    assert.ok(Math.abs(back.asked - short.asked) <= 2, `closed, the frame fits the card again: ${back.asked}px, was ${short.asked}px`);

    // Where the chat caps a view's height under what the rows need, the page asks for no more than the cap: the box
    // fits the frame, and its rows scroll inside it.
    setContext({ containerDimensions: { maxHeight: 460 } });
    await toggle(frame).click();
    await until(hidden, (px) => px > 20, 'the rows to scroll inside the outline');
    await until(frameHeight, (h) => h === 460, 'the frame to be as tall as the cap lets it');
    await until(() => seen.sizes.at(-1), (asked) => asked <= 460, 'the page to ask for no more than the cap');
    const capped = await outline(frame);
    assert.equal(capped.mode, 'over');
    assert.ok(capped.box.bottom <= 460, `the outline is inside the frame: ${JSON.stringify(capped.box)}`);
    // They are scrolled to keep the step you are on in view, the fifth row of seven, and once the page has drawn at
    // the frame's new height the list fades out at each end that has rows out of sight past it, and only there. Which
    // ends those are depends on where the list was as the frame changed height.
    await until(() => inView(frame, '#map-list [aria-current="step"]', '#step-map'), Boolean, 'the step you are on to be in view');
    const ends = await until(
      () =>
        frame.evaluate(() => {
          const list = document.getElementById('step-map');
          const fades = (end) => getComputedStyle(list).getPropertyValue(end).trim() !== '0px';
          return { hidden: { above: list.scrollTop > 0, below: list.scrollHeight - list.clientHeight - list.scrollTop > 0 }, faded: { above: fades('--above'), below: fades('--below') } };
        }),
      ({ hidden, faded }) => hidden.above === faded.above && hidden.below === faded.below,
      'the list to fade out where rows are out of sight, and only there',
    );
    assert.ok(ends.hidden.above, `rows are out of sight above the step you are on: ${JSON.stringify(ends)}`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('at 390px the thin bar shows, and its list has the summary lines', { timeout: 60000 }, async () => {
  const phone = { ...INLINE, ...CLAUDE.dark.context, platform: 'mobile', deviceCapabilities: { touch: true, hover: false } };
  const { tab, frame, bridge, seen } = await openHost(CAPS, phone, { width: 390, touch: true });
  try {
    await inChat(tab, 'dark');
    const { lesson } = results.quicksort.result.structuredContent;
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    await press(frame);
    const bar = await outline(frame);
    assert.equal(bar.mode, null, 'no outline on a phone');
    assert.equal(bar.box, null);
    assert.deepEqual(bar.bar, { segments: true, back: true, on: true }, 'the thin bar: back, the segments, on');
    assert.equal(bar.next, `Next 3 ${lesson.blocks[2].title}`);

    await frame.locator('#segs').click();
    const o = await outline(frame);
    assert.ok(o.list && !o.strip);
    assert.equal(o.card, null, 'the list is in place of the card');
    assert.deepEqual(o.rows.map((r) => r.summary), ['What you will be able to do', ...lesson.blocks.map((b) => b.summary), 'Say it in your own words, and see what to go over'], 'a summary under every name');
    assert.ok(o.rows.every((r) => r.summaryUnder), 'under the name');
    assert.deepEqual(o.rows.map((r) => r.said).slice(1), ['read', 'you are here', 'next', 'not started', 'not started', 'not started'], 'and how each went beside it');
    assert.ok(o.rows.every((r) => r.saidAt === 'beside'), `on the name’s own line: ${JSON.stringify(o.rows.map((r) => r.saidAt))}`);
    assert.deepEqual(o.rows.map((r) => r.mark), ['ok', 'ok', 'now', 'todo', 'todo', 'todo', 'todo']);
    assert.equal(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'nothing wider than the phone');
    await shoot(tab, frame, 'outline-phone');
    await row(frame, 3).click();
    assert.equal(await at(frame), 'step-check');
    assert.equal((await outline(frame)).list, false, 'closed once a step is picked');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('back on the opening card, its list has each step’s name whole with its mark at the row’s end, at every width, whatever the outline shows', { timeout: 90000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context });
  try {
    await tab.setViewportSize({ width: 1280, height: 1000 });
    await inChat(tab, 'dark');
    const { lesson } = results.quicksort.result.structuredContent;
    await teach(bridge, 'quicksort');
    await opened(frame);
    // Step 1 read, the run walked past, the question missed, the comparison read, and one of the two problems right.
    await press(frame);
    await press(frame);
    await press(frame);
    await now(frame).locator('.opt').nth(1).click();
    await now(frame).getByRole('button', { name: 'Think so', exact: true }).click();
    await frame.locator('.chip').nth(4).click();
    await press(frame);
    assert.equal(await at(frame), 'step-practice');
    await now(frame).locator('.answer').fill('15');
    await press(frame);
    await until(() => now(frame).locator('.band').textContent(), (t) => /^Correct/.test(t), 'practice marked right');
    await frame.locator('.chip').first().click();
    assert.equal(await at(frame), 'step-goal');

    // The list's own row, whatever is beside the card: the plain number, the name over as many lines as it needs, and at
    // the end the mark of a step that has one. What the step is for and how it went are in its tooltip.
    const went = ['read', 'not run yet', '0 of 1 right first time · 1 back in Review', 'read', '1 of 2 tried · 1 right first time'];
    const listed = async (px, mode) => {
      const what = `${px}px, ${mode ?? 'no outline'}`;
      const o = await outline(frame);
      assert.equal(o.mode, mode, what);
      const plan = await now(frame).locator('.plan button').evaluateAll((all) =>
        all.map((b) => {
          const [n, t, mark] = ['.n', '.t', '.disc'].map((part) => b.querySelector(part));
          const r = (e) => e.getBoundingClientRect();
          return {
            n: n.textContent,
            ringed: parseFloat(getComputedStyle(n).borderTopWidth) > 0,
            whole: t.scrollWidth <= t.clientWidth + 1 && getComputedStyle(t).textOverflow !== 'ellipsis' && r(t).height > 0 && r(t).left >= r(n).right - 0.5,
            mark: mark?.className.replace(/^disc\s*/, '') ?? null,
            atEnd: !mark || (r(mark).left >= r(t).right - 0.5 && Math.abs(r(b).right - parseFloat(getComputedStyle(b).paddingRight) - r(mark).right) <= 1),
            tip: b.title.split('\n'),
          };
        }),
      );
      assert.deepEqual(plan.map((r) => r.n), lesson.blocks.map((_, k) => String(k + 1)), what);
      assert.ok(plan.every((r) => !r.ringed), `${what}: plain numbers, not the outline’s rings`);
      assert.ok(plan.every((r) => r.whole), `${what}: each name whole, after its number: ${JSON.stringify(plan)}`);
      assert.deepEqual(plan.map((r) => r.mark), ['done', null, 'wrong', 'done', null], `${what}: the mark of every step that has one`);
      assert.ok(plan.every((r) => r.atEnd), `${what}: at the row’s end: ${JSON.stringify(plan)}`);
      assert.deepEqual(plan.map((r) => r.tip), lesson.blocks.map((b, k) => [b.summary, went[k]]), `${what}: what each step is for, and how it went`);
      // The outline open beside it says how a step went only where there is a result to tell (the question missed, and
      // the practice with one of its two problems tried). Step 1, read, is next and says no more.
      if (mode === 'side') assert.deepEqual(o.rows.map((r) => r.said), ['you are here', 'next', null, went[2], null, went[4], null], `${what}: the outline’s rows`);
    };
    for (const [px, mode] of [[1200, 'side'], [760, 'strip'], [620, 'strip'], [390, null]]) {
      await setWidth(tab, frame, px);
      await listed(px, mode);
      if (px === 760) await shoot(tab, frame, 'outline-goal');
    }
    // And beside the outline opened where the card is at its narrowest.
    await setWidth(tab, frame, BESIDE);
    await toggle(frame).click();
    await listed(BESIDE, 'side');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// The longest lesson there can be: python-basics with more notes in place of its code blocks (which would fetch Python
// from the internet) and two of its problems asked twice. 12 steps, and a review card for each of its 10 questions and
// problems once they are skipped.
async function longLesson() {
  const ex = await load('python-basics');
  const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
  const [first, ...rest] = ex.lesson.blocks.filter((b) => b.type !== 'code').map((b) => (b.type === 'practice' ? { ...b, problems: [...b.problems, ...b.problems.slice(0, 2)] } : b));
  const more = Array.from({ length: 11 - rest.length }, (_, k) => ({ ...first, id: `more-${k + 1}`, title: `One more idea, ${k + 1}` }));
  const lesson = { ...ex.lesson, blocks: [first, ...more, ...rest] };
  const args = { research: saved.structuredContent.research, lesson };
  const taught = await client.callTool({ name: 'teach', arguments: args });
  assert.notEqual(taught.isError, true, taught.content?.[0]?.text);
  return { args, taught, lesson };
}

test('a 12-step lesson with review cards, inline at 760px: folded, the frame is no taller than the open card needs; open, the frame holds the outline up to 640px; the step you are on is in view', { timeout: 120000 }, async () => {
  const { args, taught, lesson } = await longLesson();
  const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context });
  try {
    await tab.setViewportSize({ width: 1280, height: 1000 });
    const blocks = lesson.blocks;
    const checks = blocks.filter((b) => b.type === 'quiz' || b.type === 'practice');
    assert.equal(blocks.length, 12);
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(taught);
    await opened(frame);
    await press(frame);
    // Every question and problem skipped, so each comes back on a review card before the recap.
    for (const b of checks) {
      await goTo(frame, blocks.indexOf(b) + 1);
      for (const _ of b.questions ?? b.problems) await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    }
    await goTo(frame, blocks.length);
    assert.equal(await at(frame), `step-${blocks.at(-1).id}`);
    await now(frame).getByRole('button', { name: 'Skip the cards' }).click();
    assert.equal(await at(frame), `step-${checks[0].id}-0-review`);
    assert.equal((await outline(frame)).chips.length, 24, '12 steps, 10 review cards, the goal and the recap');

    // Folded: on the first step, a review card in the middle, the last one, and the recap at the end, whose card, with
    // all there is to go over, is tall enough for every number. The strip does not scroll in the chat: it shows the
    // numbers round the step you are on, and says at each end how many more there are (more: the ends that do).
    // page-tests/host-fix-outline.js has the strip's ends in full.
    const strip = async (what, more) => {
      const fit = await fitted(frame, seen);
      const o = await outline(frame);
      assert.equal(o.mode, 'strip', what);
      assert.ok(o.box.bottom <= fit.needs, `${what}: the strip ends inside the page (${Math.round(o.box.height)}px beside a ${Math.round(o.card.height)}px card)`);
      assert.ok(await inView(frame, '#chips [aria-current="step"]', '#chips'), `${what}: the number of the step you are on is in view`);
      assert.ok(await frame.evaluate(() => document.getElementById('chips').scrollHeight <= document.getElementById('chips').clientHeight + 1), `${what}: the numbers do not scroll in the strip`);
      const ends = await frame.evaluate(() => ['more-up', 'more-down'].map((id) => !document.getElementById(id).hidden));
      assert.deepEqual({ above: ends[0], below: ends[1] }, more, `${what}: how many more, where there are more`);
      return fit;
    };
    await strip('on a review card', { above: true, below: true });
    await goTo(frame, 1);
    assert.equal(await at(frame), `step-${blocks[0].id}`);
    await strip('on the first step', { above: false, below: true });
    await goTo(frame, 22);
    assert.match(await at(frame), /-review$/);
    await strip('on the last review card', { above: true, below: false });
    await goTo(frame, 23);
    assert.equal(await at(frame), 'step-recap');
    await strip('on the recap', { above: false, below: false });

    // Open beside the card, in a chat wide enough for both: the frame grows to hold the outline, up to 640px, and the
    // rows scroll in it, with the one of the step you are on in view.
    await setWidth(tab, frame, BESIDE);
    await goTo(frame, 13);
    if ((await outline(frame)).mode !== 'side') await toggle(frame).click();
    const frameHeight = async () => (await tab.locator('#f').boundingBox()).height;
    const rows = async (what, more) => {
      const o = await until(() => outline(frame), (x) => x.mode === 'side' && x.box.height >= 600, `${what}: the outline as tall as it goes`);
      assert.ok(o.card.width >= 520, `${what}: the card is ${o.card.width}px wide`);
      assert.ok(o.box.height <= Math.max(640, o.card.height) + 1, `${what}: the box stops at 640px, or at the foot of a taller card (${o.box.height}px beside a ${o.card.height}px card)`);
      await until(frameHeight, (h) => h >= o.box.bottom, `${what}: the frame to hold the outline`);
      assert.ok(await inView(frame, '#map-list [aria-current="step"]', '#step-map'), `${what}: the row of the step you are on is in view`);
      await until(() => fades(frame, '#step-map'), (f) => f.above === more.above && f.below === more.below, `${what}: the list to fade out where there are more rows`);
    };
    await rows('on a review card, open', { above: true, below: true });
    assert.ok(await frame.evaluate(() => document.getElementById('step-map').scrollHeight > document.getElementById('step-map').clientHeight), 'the rows scroll inside the outline');
    // Each check that was skipped says so under its name, and that it comes back; a step not opened says nothing more.
    const open = (await outline(frame)).rows;
    for (const b of checks) assert.match(open[blocks.indexOf(b) + 1].said, /^\d+ skipped · \d+ back in Review$/, `how ${b.id} went`);
    assert.deepEqual([open[12].ring, open[12].said], ['unsure', 'skipped'], 'the cards, skipped');
    assert.deepEqual([open[23].ring, open[23].said], ['ok', null], 'the recap, opened before, has no result of its own: its card sums up the others');
    assert.equal(open[14].said, 'next', 'the card Continue goes to says so');
    assert.deepEqual(open.filter((r, k) => r.ring === 'todo' && k !== 14).map((r) => r.said), Array(16).fill(null), 'and the 8 steps and 8 cards not opened say nothing more');
    assert.ok(open.every((r) => !r.cut), 'none of it cut off');
    await row(frame, 23).click();
    assert.equal(await at(frame), 'step-recap');
    await rows('on the recap, open', { above: true, below: false });
    // The fade is no deeper than what is out of sight past it: 5px short of the end, the last row shows whole.
    const nearEnd = await frame.evaluate(() => {
      const box = document.getElementById('step-map');
      box.scrollTop = box.scrollHeight - box.clientHeight - 5;
      return new Promise((scrolled) => requestAnimationFrame(() => requestAnimationFrame(() => scrolled({ left: box.scrollHeight - box.clientHeight - box.scrollTop, fade: parseFloat(getComputedStyle(box).getPropertyValue('--below')) }))));
    });
    assert.ok(nearEnd.left > 0 && nearEnd.fade <= nearEnd.left + 0.5, `no more fades than is hidden: ${JSON.stringify(nearEnd)}`);
    await row(frame, 1).click();
    await rows('on the first step, open', { above: false, below: true });
    // Folded on a later step, the strip shows that step's number.
    await row(frame, 14).click();
    await toggle(frame).click();
    await strip('folded on a review card', { above: true, below: true });

    // With no room beside the card, the outline opens over it. So many rows do not all show: the box stops at 640px,
    // the frame grows to hold it, and the rows scroll inside it.
    await setWidth(tab, frame, 717);
    await toggle(frame).click();
    await until(async () => (await outline(frame)).box.height, (h) => Math.abs(h - 640) <= 1, 'the outline to be 640px tall');
    const over = await outline(frame);
    assert.equal(over.mode, 'over');
    await until(frameHeight, (h) => h >= over.box.bottom, 'the frame to hold the outline');
    assert.ok(await inView(frame, '#map-list [aria-current="step"]', '#step-map'), 'over the card: the row of the step you are on is in view');
    assert.deepEqual(await fades(frame, '#step-map'), { above: true, below: true, mask: true });
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('marks, "you are here", Esc and focus: the rows show each step as its number does, on a phone and in the outline', { timeout: 90000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS, INLINE);
  try {
    await tab.setViewportSize({ width: 1280, height: 1000 });
    const { lesson } = results.quicksort.result.structuredContent;
    const blocks = lesson.blocks;
    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    // Step 1 read, the run skipped past, the quiz missed twice, the comparison read, a practice problem right.
    await frame.locator('.chip').nth(quiz + 1).click();
    const wrong = blocks[quiz].questions[0].answer === 0 ? 1 : 0;
    await now(frame).locator('.opt').nth(wrong).click();
    await now(frame).getByRole('button', { name: 'Sure', exact: true }).click();
    await press(frame);
    await now(frame).locator('.opt').nth(wrong).click();
    await press(frame);
    while ((await at(frame)) !== 'step-practice') await press(frame);
    await now(frame).locator('.answer').fill('15');
    await press(frame);
    await until(() => now(frame).locator('.band').textContent(), (t) => /^Correct/.test(t), 'practice marked right');

    const chips = (await outline(frame)).chips;
    assert.deepEqual(chips, ['ok', 'ok', 'todo', 'miss', 'ok', 'now', 'todo']);
    const went = [lesson.goal, 'read', 'not started', '0 of 1 right first time · 1 back in Review', 'read', 'you are here', 'next, after the review'];
    for (const [px, opens, mode] of [[BESIDE, '#map-btn', 'side'], [620, '#map-btn', 'over'], [390, '#segs', null]]) {
      await setWidth(tab, frame, px);
      const opener = frame.locator(opens);
      assert.equal(await opener.getAttribute('aria-expanded'), 'false', `${px}px: closed`);
      await opener.click();
      assert.equal(await opener.getAttribute('aria-expanded'), 'true');
      const o = await outline(frame);
      assert.equal(o.mode, mode, `${px}px`);
      // A phone's rows start with the mark, whatever it is. The outline's start with the number, coloured as the strip
      // has it, and end with the mark of a step that has one.
      if (mode === null) assert.deepEqual(o.rows.map((r) => r.mark), chips, `${px}px: each mark as its number shows it`);
      else {
        assert.deepEqual(o.rows.map((r) => r.ring), chips, `${px}px: each number coloured as the strip has it`);
        assert.deepEqual(o.rows.map((r) => r.mark), ['ok', 'ok', null, 'miss', 'ok', null, null], `${px}px: a mark on each step done or missed`);
      }
      assert.ok(o.rows.every((r) => r.clear), `${px}px: no mark has words run into it`);
      assert.deepEqual(o.rows.map((r) => r.here), chips.map((c) => c === 'now'), `${px}px: the step you are on`);
      assert.equal(o.rows[5].said, 'you are here', `${px}px`);
      assert.equal(o.rows[6].said, 'next, after the review', `${px}px: where Continue goes`);
      assert.equal(await frame.evaluate(() => document.activeElement.getAttribute('aria-current')), 'step', `${px}px: focus on the step you are on`);
      // How each went, whole. A phone's rows all say it, beside the name. The outline's say it under the name where
      // there is a result to tell (the quiz that was missed), and leave the rest to the mark. Every row has it in its
      // name, for a screen reader.
      if (mode === null) assert.deepEqual(o.rows.map((r) => [r.said, r.saidAt]), went.map((line) => [line, 'beside']), `${px}px`);
      else assert.deepEqual(o.rows.map((r) => [r.said, r.saidAt]), went.map((line, k) => (k === 3 || k >= 5 ? [line, 'under'] : [null, null])), `${px}px`);
      assert.ok(o.rows.every((r) => !r.cut), `${px}px: none of it cut off`);
      assert.equal(o.rows[3].called, `3. ${blocks[quiz].title}, not quite, ${went[3]}`);
      assert.equal(o.rows[5].called, `5. ${blocks[4].title}, you are here`);
      assert.equal(o.rows[2].called, `2. ${blocks[1].title}, not started`);

      // Esc closes rows that are over the card or in its place, and gives the keyboard back; beside the card they stay.
      await tab.keyboard.press('Escape');
      if (mode === 'side') {
        assert.equal((await outline(frame)).mode, 'side', 'beside the card, Esc leaves the outline be');
        await opener.click();
      } else assert.equal(await frame.evaluate(() => document.activeElement.id), opens.slice(1), `${px}px: focus back on the button`);
      assert.equal((await outline(frame)).list, false, `${px}px: closed`);
      assert.equal(await opener.getAttribute('aria-expanded'), 'false');
    }
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a row of the outline says how its step went where there is a result to tell: a check answered, a card of the review, a step to look at again', { timeout: 90000 }, async () => {
  const host = await openHost(CAPS, FILLED, { width: 1200 });
  const { tab, frame, bridge, seen } = host;
  try {
    await windowed(host, { width: 1200, height: 800 });
    const said = async () => (await outline(frame)).rows.map((r) => r.said);
    const rings = async () => (await outline(frame)).rows.map((r) => r.ring);

    // Quicksort: the idea read, the run walked past, the question right, the comparison read, one problem right and
    // one missed.
    const quick = results.quicksort.result.structuredContent.lesson;
    await teach(bridge, 'quicksort');
    await opened(frame);
    for (const _ of [1, 2, 3]) await press(frame);
    assert.equal(await at(frame), 'step-check');
    await now(frame).locator('.opt').nth(quick.blocks[2].questions[0].answer).click();
    await now(frame).getByRole('button', { name: 'Sure', exact: true }).click();
    await press(frame);
    await press(frame);
    assert.equal(await at(frame), 'step-practice');
    await now(frame).locator('.answer').fill('15');
    await press(frame);
    await until(() => now(frame).locator('.band').textContent(), (t) => /^Correct/.test(t), 'the first problem marked right');
    await press(frame);
    await now(frame).locator('.answer').fill('3');
    await press(frame);
    await until(() => now(frame).locator('.band').textContent(), (t) => /^Not quite/.test(t), 'the second marked wrong');
    // Back on the comparison: the question says it went right, and the practice what became of its two problems. The
    // steps with nothing marked in them say nothing more than their mark.
    await row(frame, 4).click();
    assert.deepEqual(await rings(), ['ok', 'ok', 'todo', 'ok', 'now', 'miss', 'todo']);
    assert.deepEqual(await said(), [null, null, null, '1 of 1 right first time', 'you are here', 'next · 1 of 2 right first time · 1 back in Review', null]);
    // On the goal, four rows have a line of their own under the summary. In a window 800px tall all seven rows still
    // show: nothing to scroll to.
    await row(frame, 0).click();
    assert.deepEqual(await said(), ['you are here', 'next', null, '1 of 1 right first time', null, '1 of 2 right first time · 1 back in Review', null]);
    const hidden = await frame.evaluate(() => document.getElementById('step-map').scrollHeight - document.getElementById('step-map').clientHeight);
    assert.ok(hidden <= 1, `every row shows at 1200 by 800: ${hidden}px of the list is out of sight`);
    await row(frame, 4).click();
    // From the last step, the row after it goes by way of the review, as Continue does. Its card skipped, the card
    // says so, and the practice says the problem is still to put right. The recap, opened and left, has no result of
    // its own.
    await row(frame, 5).click();
    await row(frame, 6).click();
    assert.equal(await at(frame), 'step-practice-1-review');
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.equal(await at(frame), 'step-recap');
    await row(frame, 4).click();
    assert.deepEqual(await rings(), ['ok', 'ok', 'todo', 'ok', 'now', 'miss', 'unsure', 'ok']);
    assert.deepEqual(await said(), [null, null, null, '1 of 1 right first time', 'you are here', 'next · 1 of 2 right first time · 1 still to put right', 'skipped', null]);
    assert.ok((await outline(frame)).rows.every((r) => !r.cut), 'none of it cut off');
    // On the review card, the recap is next and says only that: its line, the lesson's score so far, is in its name.
    await row(frame, 6).click();
    const last = (await outline(frame)).rows.at(-1);
    assert.equal(last.said, 'next');
    assert.equal(last.called, 'Recap, done, next · questions: 1 of 1 right first time; practice problems: 1 of 2 right first time');

    // The balisong lesson: its how-to with two of its four steps seen, and its Try it skipped. Not a check, but a step
    // to look at again, so its row says why.
    const bali = results['balisong-y2k'].result.structuredContent.lesson;
    const how = bali.blocks.findIndex((b) => b.type === 'steps');
    await teach(bridge, 'balisong-y2k');
    await until(() => frame.locator('#title').textContent(), (t) => t === bali.topic, 'the balisong lesson');
    await press(frame);
    await row(frame, how + 1).click();
    await now(frame).locator('.step-list button').last().click();
    await press(frame);
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.equal(await at(frame), `step-${bali.blocks[how + 1].id}`, 'Skip moves on');
    assert.deepEqual(await rings(), ['ok', 'ok', 'todo', 'todo', 'unsure', 'now', 'todo', 'todo']);
    assert.deepEqual(await said(), [null, null, null, null, `2 of ${bali.blocks[how].items.length} seen · Try it skipped`, 'you are here', 'next', null]);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a name too long for its row breaks short of the row’s mark, and the lines under it run to the row’s end', { timeout: 60000 }, async () => {
  const host = await openHost(CAPS, FILLED, { width: 1200 });
  const { tab, frame, bridge, seen } = host;
  try {
    await windowed(host, { width: 1200, height: 800 });
    // The first step's name is one word, longer than a row is wide.
    const lesson = structuredClone(results.quicksort.result.structuredContent.lesson);
    lesson.blocks[0].title = 'Partitioningaroundthelastitemasthepivot';
    await bridge.sendToolResult(withLesson('quicksort', lesson));
    await opened(frame);
    await press(frame);
    await press(frame);
    const where = await frame.evaluate(() => {
      const row = document.querySelectorAll('#map-list .map-row')[1];
      const box = (e) => e.getBoundingClientRect();
      const lines = (e) => {
        const words = document.createRange();
        words.selectNodeContents(e);
        return [...words.getClientRects()];
      };
      const icon = box(row.querySelector('.mk svg'));
      const list = document.getElementById('step-map');
      return {
        mark: row.querySelector('.mk').className,
        nameLines: lines(row.querySelector('.t')).length,
        nameEnds: Math.max(...lines(row.querySelector('.t')).map((l) => l.right)),
        markStarts: icon.left,
        markEnds: icon.right,
        summaryEnds: box(row.querySelector('.s')).right,
        sideways: list.scrollWidth - list.clientWidth,
      };
    });
    assert.equal(where.mark, 'mk ok', 'the step is read, so its row has a mark');
    assert.ok(where.nameLines >= 2, 'the name breaks onto a second line');
    assert.ok(where.nameEnds <= where.markStarts - 4, `the name stops short of the mark: ${JSON.stringify(where)}`);
    assert.ok(where.summaryEnds >= where.markEnds - 1, `the summary’s line runs to the row’s end, under the mark’s column: ${JSON.stringify(where)}`);
    assert.ok(where.sideways <= 0, 'and the list is no wider for it');
    assert.ok((await outline(frame)).rows.every((r) => r.clear), 'no mark has words run into it');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a block with no summary gets a made-up line; one with a bad summary is shown without it', { timeout: 90000 }, async () => {
  const host = await openHost(CAPS, FILLED, { width: 1200 });
  const { tab, frame, bridge, seen } = host;
  try {
    await windowed(host, { width: 1200, height: 800 });
    const lines = async () => (await outline(frame)).rows.map((r) => r.summary).slice(1, -1);
    const start = async (result, topic) => {
      await bridge.sendToolResult(result);
      await until(() => frame.locator('#title').textContent(), (t) => t === topic, `the lesson on ${topic}`);
      await press(frame);
    };
    // Quicksort: no summary on the note or the practice, a number for one on the run, and one far too long on the quiz.
    const quick = structuredClone(results.quicksort.result.structuredContent.lesson);
    const by = (type) => quick.blocks.find((b) => b.type === type);
    delete by('note').summary;
    delete by('practice').summary;
    by('algorithm').summary = 42;
    by('quiz').summary = 'x'.repeat(400);
    await start(withLesson('quicksort', quick), quick.topic);
    assert.deepEqual(await lines(), ['One idea to read', 'Quicksort on 8 numbers, one move at a time', 'A question to predict', by('compare').summary, '2 problems to work out']);
    // The blocks with a bad summary are shown as any other, and the tutor hears what was wrong with it.
    assert.equal((await outline(frame)).rows.length, quick.blocks.length + 2, 'no block left out');
    await row(frame, 3).click();
    assert.equal(await at(frame), 'step-check');
    assert.equal(await now(frame).locator('.left-out').count(), 0, 'nothing is said to be missing');
    assert.equal(await now(frame).locator('.opt').count(), by('quiz').questions[0].options.length);
    assert.match(seen.context.at(-1), /blocks\[1\]\.summary: must be some text/);
    assert.match(seen.context.at(-1), /blocks\[2\]\.summary: must be at most 100 characters/);

    // Every other kind of block, with no summary: a line from its kind and its size, never a piece of its text.
    const bali = structuredClone(results['balisong-y2k'].result.structuredContent.lesson);
    for (const b of bali.blocks) delete b.summary;
    await start(withLesson('balisong-y2k', bali), bali.topic);
    // (Footage's line does not say again what its name, "Your try beside a pro's", says.)
    assert.deepEqual(await lines(), ['One idea to read', 'A drawing to look at', 'The move in 3D, to watch slowly', '4 steps to follow, then try it', 'Film a try and compare it', '3 questions to answer']);

    const ex = await load('python-basics');
    const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
    const taught = await client.callTool({ name: 'teach', arguments: { research: saved.structuredContent.research, lesson: ex.lesson } });
    assert.notEqual(taught.isError, true, taught.content?.[0]?.text);
    await tab.route(/cdn\.jsdelivr\.net/, (route) => route.abort());
    const py = structuredClone(taught.structuredContent.lesson);
    for (const b of py.blocks) delete b.summary;
    await start({ ...taught, structuredContent: { ...taught.structuredContent, lesson: py } }, py.topic);
    assert.deepEqual(await lines(), [
      'One idea to read',
      'A drawing to look at',
      'Code to predict, then run',
      'A drawing to look at',
      'Code to predict, then run',
      '2 things side by side',
      '3 stages that repeat',
      'Code to change',
      '4 questions to predict',
      '4 problems to work out',
      'Code to write',
      '8 cards to recall',
    ]);
    // The opening card's list has the lines too, in its tooltips.
    const all = await lines();
    await row(frame, 0).click();
    assert.deepEqual(await now(frame).locator('.plan button').evaluateAll((rows) => rows.map((b) => b.title.split('\n')[0])), all);
    assert.deepEqual(seen.errors.filter((e) => !/jsdelivr|Failed to load resource|ERR_FAILED/.test(e)), []);
  } finally {
    await tab.close();
  }
});

test('the strip’s numbers are easy to tap on a touch screen, close together with a mouse, and a focus ring shows whole', { timeout: 60000 }, async () => {
  for (const touch of [true, false]) {
    const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.light.context }, { width: 600, touch });
    try {
      await teach(bridge, 'quicksort');
      await opened(frame);
      await press(frame);
      // Once the chat has made the frame as tall as the page, where a tap lands, up and down the middle of the strip:
      // each number answers across its own height and half the gap to the next, and nothing else does.
      await until(() => frame.evaluate(() => innerHeight >= document.documentElement.scrollHeight), Boolean, 'the frame to show the whole page');
      const taps = await frame.evaluate(() => {
        // The numbers in view: the strip scrolls the rest.
        const strip = document.getElementById('chips').getBoundingClientRect();
        const chips = [...document.querySelectorAll('#chips .chip')].filter((c) => c.getBoundingClientRect().top >= strip.top && c.getBoundingClientRect().bottom <= strip.bottom);
        const x = chips[0].getBoundingClientRect().left + chips[0].getBoundingClientRect().width / 2;
        const tops = chips.map((c) => c.getBoundingClientRect().top);
        const hit = (y) => chips.findIndex((c) => c.contains(document.elementFromPoint(x, y)));
        const pitch = tops[1] - tops[0];
        return {
          pitch,
          height: chips[0].getBoundingClientRect().height,
          own: chips.map((c, k) => hit(tops[k] + 1) === k && hit(tops[k] + c.getBoundingClientRect().height - 1) === k),
          between: chips.slice(1).map((_, k) => [hit(tops[k] + pitch / 2 + chips[0].getBoundingClientRect().height / 2 - 1), hit(tops[k] + pitch / 2 + chips[0].getBoundingClientRect().height / 2 + 1)]),
        };
      });
      assert.ok(taps.own.length >= 4 && taps.own.every(Boolean), `each number answers a tap on it: ${JSON.stringify(taps)}`);
      assert.deepEqual(taps.between, taps.between.map((_, k) => [k, k + 1]), 'a tap between two goes to the nearer');
      if (touch) assert.ok(taps.pitch >= 44, `44px from one number to the next on a touch screen: ${taps.pitch}px`);
      else assert.ok(taps.pitch <= 36, `close together with a mouse: ${taps.pitch}px`);

      // A number's focus ring fits inside the strip, so none of it is cut off.
      await toggle(frame).focus();
      await tab.keyboard.press('Tab');
      const ring = await frame.evaluate(() => {
        const chip = document.activeElement;
        const strip = document.getElementById('chips').getBoundingClientRect();
        const r = chip.getBoundingClientRect();
        const s = getComputedStyle(chip);
        const out = parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset);
        return { chip: chip.classList.contains('chip'), visible: chip.matches(':focus-visible'), room: Math.min(r.top - strip.top, strip.bottom - r.bottom, r.left - strip.left, strip.right - r.right) - out };
      });
      assert.ok(ring.chip && ring.visible, JSON.stringify(ring));
      assert.ok(ring.room >= 0, `the ring fits round the number: ${JSON.stringify(ring)}`);
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('at 600px and wider full screen and settings sit beside the title, and Alt+← and → go back and on', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS, INLINE);
  try {
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    const where = await frame.evaluate(() => {
      const r = (id) => document.getElementById(id).getBoundingClientRect();
      const title = document.getElementById('title').getClientRects()[0];
      return { title: { top: title.top, bottom: title.bottom, right: title.right }, full: r('full-btn'), settings: r('settings-btn'), card: document.querySelector('.step[data-state="now"] .cell').getBoundingClientRect().right };
    });
    for (const b of [where.full, where.settings]) {
      assert.ok(b.width > 0 && b.left > where.title.right, 'to the right of the title');
      assert.ok(b.top < where.title.bottom && b.bottom > where.title.top, `level with the title’s first line: ${JSON.stringify(where)}`);
    }
    assert.ok(Math.abs(where.settings.right - where.card) <= 1, 'ending where the card ends');
    assert.ok(await frame.locator('#full-top').isHidden(), 'one full screen button');
    // Settings open under the title, as before.
    await frame.locator('#settings-btn').click();
    assert.ok(await frame.locator('#settings').isVisible());
    await frame.locator('#settings-btn').click();
    assert.ok(await frame.locator('#settings').isHidden());

    // No arrows to press: Alt+← and → go back and on from the card. In the outline the arrows are its own: they move
    // between the steps, and Enter opens one, while Alt+→ there does nothing.
    assert.equal(await at(frame), 'step-idea');
    await now(frame).locator('h2').focus();
    await tab.keyboard.press('Alt+ArrowRight');
    assert.equal(await at(frame), 'step-run');
    await tab.keyboard.press('Alt+ArrowRight');
    assert.equal(await at(frame), 'step-check');
    await tab.keyboard.press('Alt+ArrowLeft');
    assert.equal(await at(frame), 'step-run');
    await frame.locator('.chip').nth(2).focus();
    await tab.keyboard.press('Alt+ArrowRight');
    assert.equal(await at(frame), 'step-run', 'Alt+→ in the outline acts there only');
    await tab.keyboard.press('ArrowDown');
    await tab.keyboard.press('Enter');
    assert.equal(await at(frame), 'step-check', 'the outline’s own arrow, then Enter');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('beside an open outline at its narrowest (920px in the chat) the 3D steps card and the algorithm run still fit the card', { timeout: 90000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context }, { width: BESIDE });
  try {
    await tab.setViewportSize({ width: 1280, height: 1000 });
    await inChat(tab, 'dark');
    // What is wider than the open card or runs out of it, and whether the page scrolls sideways.
    const spill = () =>
      frame.evaluate(() => {
        const card = document.querySelector('.step[data-state="now"] .cell');
        const c = card.getBoundingClientRect();
        const out = [...card.querySelectorAll('*')].filter((e) => {
          if (!e.getClientRects().length || e.closest('.table-scroll, .code-wrap, svg, .sr-only')) return false;
          const r = e.getBoundingClientRect();
          return r.left < c.left - 1 || r.right > c.right + 1;
        });
        return { card: Math.round(c.width), out: out.map((e) => `${e.tagName.toLowerCase()}.${e.className}`), sideways: document.documentElement.scrollWidth - innerWidth };
      });
    for (const [name, id, check] of [
      ['quicksort', 'run', async () => assert.ok((await now(frame).locator('.bars .bar').count()) >= 8, 'the bars')],
      ['balisong-y2k', 'how', async () => {
        const rig = await now(frame).locator('.steps-rig .rig-canvas').boundingBox();
        const list = await now(frame).locator('.step-list').boundingBox();
        assert.ok(rig && rig.width >= 180, `the 3D model has room: ${JSON.stringify(rig)}`);
        assert.ok(list.x >= rig.x + rig.width, 'with the steps beside it');
        assert.ok(list.width >= 200, `and the steps have room to read: ${list.width}px`);
      }],
    ]) {
      await teach(bridge, name);
      await until(() => frame.locator('#title').textContent(), (t) => t === results[name].args.lesson.topic, `the ${name} lesson`);
      await press(frame);
      if ((await outline(frame)).mode !== 'side') await toggle(frame).click();
      const k = results[name].args.lesson.blocks.findIndex((b) => b.id === id);
      await row(frame, k + 1).click();
      assert.equal(await at(frame), `step-${id}`);
      const s = await spill();
      assert.equal((await outline(frame)).mode, 'side');
      assert.ok(s.card >= 520, `${name}: the card is ${s.card}px wide`);
      assert.deepEqual(s.out, [], `${name}: nothing runs out of the card`);
      assert.ok(s.sideways <= 0, `${name}: the page does not scroll sideways`);
      await check();
      await shoot(tab, frame, `outline-tight-${id}`);
    }
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('the whole lesson on one page, and the lesson file on its own: the outline stays in view as the cards scroll', { timeout: 90000 }, async () => {
  // Full screen, with every card open: the outline sticks while the page scrolls, and a row brings its card up.
  const host = await openHost(CAPS, FILLED, { width: 1200 });
  const { tab, frame, bridge, seen } = host;
  try {
    await windowed(host, { width: 1200, height: 700 });
    const lesson = { ...results.quicksort.result.structuredContent.lesson, pace: 'page' };
    await bridge.sendToolResult(withLesson('quicksort', lesson));
    await opened(frame);
    const o = await outline(frame);
    assert.equal(o.mode, 'side', 'the outline shows from the start when every card does');
    assert.equal(await frame.locator('.step[data-state="now"]').count(), lesson.blocks.length + 2);
    await row(frame, 5).click();
    await until(() => frame.evaluate(() => scrollY), (y) => y > 200, 'the page to scroll to the card');
    assert.ok(await frame.evaluate(() => document.getElementById('step-practice').getBoundingClientRect().top < innerHeight / 2), 'the practice card has come up');
    const stuck = await outline(frame);
    assert.ok(stuck.box.top >= 0 && stuck.box.bottom <= 700, `the outline is still in view: ${JSON.stringify(stuck.box)}`);
    assert.deepEqual(stuck.rows.map((r) => r.here), stuck.rows.map((_, k) => k === 5));
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }

  // The file the server writes, opened in a browser tab with no chat around it.
  const file = results.quicksort.result.content.map((c) => c.text ?? '').join('\n').match(/^File: (.+)$/m)[1];
  const page = await browser.newPage({ viewport: { width: 1200, height: 700 }, deviceScaleFactor: SHOTS ? 2 : 1, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  try {
    await page.goto(`file://${file}`);
    await page.waitForSelector('html[data-ready]');
    await page.locator('.step[data-state="now"] [data-primary]').click();
    const alone = await outline(page);
    assert.equal(alone.mode, 'side', 'open at 1200px');
    assert.ok(alone.rows.every((r) => r.summary), 'with its summaries');
    assert.ok(alone.box.height > alone.card.height, `as tall as its rows need, not held to the card: ${alone.box.height}px beside a ${alone.card.height}px card`);
    assert.ok(alone.box.bottom <= 700, 'and inside the window');
    await page.setViewportSize({ width: 700, height: 700 });
    await until(async () => (await outline(page)).mode, (m) => m === 'strip', 'the strip in a narrower window');
    await page.setViewportSize({ width: 500, height: 700 });
    await until(async () => (await outline(page)).mode, (m) => m === null, 'no outline in a narrow window');
    assert.ok((await outline(page)).bar.segments, 'the thin bar instead');
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});
