// node --test page-tests/host-outline.js
//
// The steps down the side, laid out by the frame's width. From 1050px they are the outline, open beside the card from the
// opening card on: a row a step, with its number, its name, a line that says what it is for, and its mark. It folds to the
// rail, a column of numbers and marks, which is what shows from 600px. There the tool over the numbers opens Contents,
// with every row in full, in the card's place. Under 600px the head's track of marks opens it. None of them covers the
// card or scrolls in itself: where there are more steps than have room, those round the step you are on show, and each
// cut end says how many more there are. A step's line is the lesson's own summary of the block, or one the page makes up
// from what the block has. How a step went is its mark, in Contents and on the opening card with a word beside it, and
// in full in the row's tooltip. page-tests/host-d-frame.js measures the places and sizes of all this.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, client, load, browser, openHost as open, until, now, label, press, onward, opened, shoot, at, setWidth, steady, innerScrolls, SHOTS, checkAs } from './harness.js';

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

// The steps as they show: how they are laid out (mode: 'side', the outline; 'strip', the rail; null on a phone), whether
// the tool over them is lit (open), where the box of them, the open card and Contents in its place are, and what each cut
// end says. side: the rows down the side; rows: those of Contents. Of a row, summary, said (the word for how its step
// went) and mark are what it shows of them, null where it shows none; saidAt: the word on the name's own line, or under
// it; oneLine: its name and summary each keep to a line; clear: its words and its mark are clear of each other; called:
// its name for a screen reader; full: the lines of its tooltip; step: the step it opens.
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
      const [n, t, s, o, disc] = ['.n', '.t', '.s', '.o', '.disc'].map((part) => b.querySelector(part));
      const words = [t, s, o].filter(shows).map(box);
      const line = (e) => parseFloat(getComputedStyle(e).lineHeight);
      const apart = (p, q) => p.right <= q.left || p.left >= q.right || p.bottom <= q.top + 1 || p.top >= q.bottom - 1;
      return {
        shows: shows(b),
        n: text(n),
        name: t.textContent,
        summary: text(s),
        said: text(o),
        saidAt: !shows(o) || !shows(t) ? null : box(o).top < box(t).top + line(t) - 1 ? 'beside' : 'under',
        oneLine: [t, s].filter(shows).every((e) => box(e).height <= line(e) + 1),
        clear: words.every((w, i) => words.every((other, j) => i === j || apart(w, other)) && (!shows(disc) || apart(w, box(disc)))),
        mark: shows(disc) ? disc.className.replace(/^disc\s*/, '') : null,
        here: b.getAttribute('aria-current') === 'step',
        called: b.getAttribute('aria-label'),
        full: b.title.split('\n'),
        step: b.dataset.step,
      };
    };
    return {
      mode: $('nb').dataset.outline ?? null,
      open: $('map-btn').getAttribute('aria-expanded') === 'true',
      box: box($('ol-box')),
      card: box(document.querySelector('.step[data-state="now"] .cell')),
      contents: box($('step-map')),
      bar: shows($('segs')),
      ends: [$('more-up'), $('more-down')].map((e) => (shows(e) ? text(e.querySelector('.n')) : null)),
      next: text($('next'))?.replace(/\s+/g, ' ').trim() ?? null,
      side: [...document.querySelectorAll('#chips .chip')].map(row),
      rows: [...document.querySelectorAll('#map-list .map-row')].map(row),
    };
  });
const toggle = (frame) => frame.locator('#map-btn');
const chip = (frame, k) => frame.locator('#chips .chip').nth(k);
const row = (frame, k) => frame.locator('#map-list .map-row').nth(k);
const focused = (frame) => frame.evaluate(() => ({ id: document.activeElement.id, step: document.activeElement.dataset.step ?? null, here: document.activeElement.getAttribute('aria-current') === 'step' }));
// To step k (0 is the goal), as a student would: by its number, or from Contents where the rail is cut short of it.
async function goTo(frame, k) {
  await steady(frame);
  if (await chip(frame, k).isVisible()) return chip(frame, k).click();
  await toggle(frame).click();
  await row(frame, k).click();
}
// Two boxes in one place: the same left edge, top and right edge, within a pixel.
const sameTop = (a, b, what) => {
  for (const edge of ['left', 'top', 'right']) assert.ok(Math.abs(a[edge] - b[edge]) <= 1, `${what}: its ${edge} edge is at ${a[edge]}px, not ${b[edge]}`);
};
// The height the page last asked the host for, once it is what shows needs and no more: the foot of the open card, or of
// Contents in its place, of the Next line under it where that shows, or of the rail beside a short card (ten rows at most
// there), plus the page's own padding below.
const fitted = (frame, seen) =>
  until(
    async () => ({
      asked: seen.sizes.at(-1),
      ...(await frame.evaluate(() => {
        const foot = (all) => Math.max(...all.filter((e) => e?.getClientRects().length).map((e) => e.getBoundingClientRect().bottom)) + scrollY + parseFloat(getComputedStyle(document.getElementById('nb')).paddingBottom);
        const $ = (id) => document.getElementById(id);
        return { needs: Math.ceil(foot([document.querySelector('.step[data-state="now"]'), $('next'), $('step-map'), $('ol-box')])), card: Math.ceil(foot([document.querySelector('.step[data-state="now"]'), $('next')])) };
      })),
    }),
    ({ asked, needs }) => Math.abs(asked - needs) <= 2,
    'the frame to be as tall as what shows needs, and no taller',
  );

test('at 1200px the outline is open beside the card from the opening card on, with a summary on every row; it folds and opens in one place, and the card keeps its own', { timeout: 90000 }, async () => {
  for (const look of ['dark', 'light']) {
    const host = await openHost(CAPS, { ...FILLED, ...CLAUDE[look].context }, { width: 1200 });
    const { tab, frame, bridge, seen } = host;
    try {
      await windowed(host, { width: 1200, height: 800 });
      await inChat(tab, look);
      const { lesson } = results.quicksort.result.structuredContent;
      await teach(bridge, 'quicksort');
      await opened(frame);
      const before = await outline(frame);
      assert.deepEqual([before.mode, before.open, before.bar], ['side', true, false], 'open beside the opening card, without being asked');
      await press(frame);
      const o = await outline(frame);
      assert.equal(o.mode, 'side');
      sameTop(o.card, before.card, 'the card after the opening one');
      sameTop(o.box, before.box, 'the outline beside it');
      assert.ok(Math.abs(o.box.width - 352) < 1, `the outline is 352px wide: ${o.box.width}px`);
      assert.ok(Math.abs(o.card.left - o.box.right - 32) < 1, `beside the card, not over it: ${o.card.left - o.box.right}px between them`);
      // A row a step: its number, its name, and the lesson's own line for it, a line each.
      assert.deepEqual(o.side.map((r) => r.n), ['', ...lesson.blocks.map((_, k) => String(k + 1)), '']);
      assert.deepEqual(o.side.map((r) => r.name), ['Goal', ...lesson.blocks.map((b) => b.title), 'Recap']);
      assert.deepEqual(o.side.map((r) => r.summary), [lesson.goal, ...lesson.blocks.map((b) => b.summary), 'Say it back in your own words.']);
      assert.ok(o.side.every((r) => r.oneLine), 'none takes two');
      assert.deepEqual(o.side.map((r) => r.here), o.side.map((_, k) => k === 1));
      // It says what comes next itself, so the Next line is not shown.
      assert.equal(o.next, null, 'no Next line beside an open outline');

      // Some results: step 2 walked past, step 3 answered wrong.
      await press(frame);
      await onward(frame);
      assert.equal(await at(frame), 'step-check');
      // A letter pressed on the outline is not an answer to the card's question.
      await chip(frame, 3).press('b');
      assert.equal(await now(frame).locator('.opt input:checked').count(), 0, 'a letter on a row picks no answer');
      await now(frame).locator('.opt').nth(1).click();
      await checkAs(frame, 'Think so');
      // A row opens its step, and the outline stays.
      await chip(frame, 4).click();
      assert.equal(await at(frame), 'step-vs');
      const walked = await outline(frame);
      assert.equal(walked.mode, 'side', 'still open');
      sameTop(walked.card, before.card, 'the card of a later step');
      assert.deepEqual(walked.side.map((r) => r.name), ['Goal', ...lesson.blocks.map((b) => b.title), 'Review', 'Recap'], 'the question missed comes back in the review');
      assert.deepEqual(walked.side.map((r) => r.mark), ['done', 'done', null, 'wrong', null, null, null, null], 'a mark at the end of each row whose step has one');
      assert.ok(walked.side.every((r) => r.clear), 'clear of the row’s words');
      assert.ok(walked.side.every((r) => r.summary && r.oneLine), 'and every row still has its summary, in a line');
      // A row leaves how its step went to the mark. In words it is in the row's name, for a screen reader, and in full
      // under the pointer.
      assert.deepEqual(walked.side.map((r) => r.said), Array(8).fill(null));
      assert.deepEqual(walked.side.map((r) => r.called), ['Goal, seen', `Step 1: ${lesson.blocks[0].title}, read`, `Step 2: ${lesson.blocks[1].title}, not tried`, `Step 3: ${lesson.blocks[2].title}, not quite`, `Step 4: ${lesson.blocks[3].title}`, `Step 5: ${lesson.blocks[4].title}, not started`, 'Review, 1 to go over', 'Recap, not started']);
      assert.deepEqual(walked.side[3].full, [lesson.blocks[2].title, lesson.blocks[2].summary, '0 of 1 right first time · 1 back in Review']);
      assert.deepEqual(walked.side[1].full, [lesson.blocks[0].title, lesson.blocks[0].summary, 'read']);
      assert.equal(await frame.evaluate(() => document.documentElement.scrollHeight <= innerHeight), true, 'the outline does not make the page taller than the frame');
      if (look === 'dark') await shoot(tab, frame, 'outline');
      else await shoot(tab, frame, 'outline-light');

      // Its tool folds it to the rail, and the Next line is back. Pressed again in the same place, it opens it again.
      // The card, which the student is reading, stays where it is.
      const tool = await toggle(frame).boundingBox();
      const again = () => tab.mouse.click(tool.x + tool.width / 2, tool.y + tool.height / 2);
      await again();
      const folded = await outline(frame);
      assert.deepEqual([folded.mode, folded.open, folded.contents], ['strip', false, null]);
      assert.deepEqual(folded.side.map((r) => [r.n, r.mark]), walked.side.map((r) => [r.n, r.mark]), 'the same numbers and marks');
      assert.ok(folded.side.every((r) => !r.summary), 'without the names');
      assert.equal(folded.next, `Next 5 ${lesson.blocks[4].title}`);
      sameTop(folded.card, before.card, 'the card beside the rail');
      assert.ok(folded.box.right < folded.card.left, 'which stands beside it');
      assert.equal((await focused(frame)).id, 'map-btn', 'the keyboard stays on the button');
      await again();
      assert.equal((await outline(frame)).mode, 'side');
      // By keyboard, the row of the step you are on is next after the button (the rows are one Tab stop: the arrows
      // move between them), and its focus ring shows whole inside its row; so does the first row's, after Home.
      await toggle(frame).focus();
      await tab.keyboard.press('Tab');
      const ring = () =>
        frame.evaluate(() => {
          const s = getComputedStyle(document.activeElement);
          return { visible: document.activeElement.matches(':focus-visible'), width: parseFloat(s.outlineWidth), room: -(parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset)) };
        });
      for (const [key, step] of [[null, 'vs'], ['Home', 'goal']]) {
        if (key) await tab.keyboard.press(key);
        assert.equal((await focused(frame)).step, step);
        const on = await ring();
        assert.ok(on.visible && on.width >= 2 && on.room >= 0, `the ring is not cut off by the outline: ${JSON.stringify(on)}`);
      }
      assert.deepEqual(await innerScrolls(frame), [], 'nothing scrolls in a box');
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('at 760px in the chat the rail shows, and Contents opens in the card’s place with every name and summary; from 1050px the outline stands beside the card, and the choice to fold it is kept', { timeout: 120000 }, async () => {
  for (const look of ['dark', 'light']) {
    const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE[look].context });
    try {
      await tab.setViewportSize({ width: 1280, height: 1000 });
      await inChat(tab, look);
      const { lesson } = results.quicksort.result.structuredContent;
      await teach(bridge, 'quicksort');
      await opened(frame);
      await press(frame);
      await press(frame);
      await onward(frame);
      await now(frame).locator('.opt').nth(1).click();
      await checkAs(frame, 'Think so');
      await chip(frame, 4).click();
      assert.equal(await at(frame), 'step-vs');

      // The rail: the numbers, each with the mark of how its step went, under the tool that opens Contents.
      const folded = await outline(frame);
      assert.deepEqual([folded.mode, folded.open, folded.contents], ['strip', false, null]);
      assert.deepEqual(folded.side.map((r) => r.n), ['', '1', '2', '3', '4', '5', '', '']);
      assert.deepEqual(folded.side.map((r) => r.mark), ['done', 'done', null, 'wrong', null, null, null, null]);
      assert.ok(folded.box.width <= 48 && folded.box.right < folded.card.left, `a narrow rail beside the card: ${JSON.stringify(folded.box)}`);
      assert.equal(folded.next, `Next 5 ${lesson.blocks[4].title}`, 'the Next line in the card');
      assert.equal(folded.bar, false, 'no track of marks in the head as well');
      assert.deepEqual([folded.side.every((r) => r.shows), folded.ends], [true, [null, null]], 'every number is in sight');
      const fit = await fitted(frame, seen);
      assert.equal(fit.needs, fit.card, 'the frame is no taller than the card needs');
      await shoot(tab, frame, look === 'dark' ? 'outline-chat' : 'outline-chat-light');

      // Contents opens where the card was, as wide, with every name and what each step is for, and beside the name how
      // it went. The numbers stay beside it. The keyboard is on the step you are on.
      await toggle(frame).click();
      await fitted(frame, seen);
      await until(() => frame.evaluate(() => scrollY), (y) => y === 0, 'the page at its top');
      const o = await outline(frame);
      assert.deepEqual([o.mode, o.open, o.card], ['strip', true, null]);
      sameTop(o.contents, folded.card, 'Contents, in the card’s place');
      sameTop(o.box, folded.box, 'the rail beside it');
      assert.deepEqual(o.rows.map((r) => r.name), ['Goal', ...lesson.blocks.map((b) => b.title), 'Review', 'Recap']);
      assert.deepEqual(o.rows.map((r) => r.summary), [lesson.goal, ...lesson.blocks.map((b) => b.summary), '1 to go over', 'Say it back in your own words.'], 'with room for what each step is for');
      assert.deepEqual(o.rows.map((r) => r.said), ['Seen', 'Read', null, 'Not quite', 'You are here', null, null, null]);
      assert.ok(o.rows.every((r) => r.said === null || r.saidAt === 'beside'), 'level with the name');
      assert.deepEqual(o.rows.map((r) => r.mark), folded.side.map((r) => r.mark), 'and the marks the numbers have');
      assert.ok(o.rows.every((r) => r.oneLine && r.clear), 'a line each, clear of the mark');
      assert.equal((await focused(frame)).step, 'vs', 'focus on the step you are on');
      assert.deepEqual(await innerScrolls(frame), [], 'with nothing to scroll in a box');
      await shoot(tab, frame, look === 'dark' ? 'outline-chat-open' : 'outline-chat-open-light');
      // A row opens its step, in the card's place again.
      await row(frame, 1).click();
      assert.equal(await at(frame), 'step-idea');
      const picked = await outline(frame);
      assert.deepEqual([picked.open, picked.contents], [false, null]);
      sameTop(picked.card, folded.card, 'the card');

      // A frame wide enough for both has the outline beside the card, and it stays open from step to step, by a row and by
      // Continue.
      await setWidth(tab, frame, 1049);
      assert.equal((await outline(frame)).mode, 'strip', 'one pixel short of the outline');
      await setWidth(tab, frame, 1050);
      const beside = await outline(frame);
      assert.equal(beside.mode, 'side');
      assert.ok(beside.card.width >= 600 && beside.box.right < beside.card.left, `beside the card, which is ${beside.card.width}px wide`);
      assert.ok(beside.side.every((r) => r.summary), 'with what each step is for');
      await chip(frame, 1).click();
      assert.equal(await at(frame), 'step-idea');
      assert.equal((await outline(frame)).mode, 'side');
      await press(frame);
      assert.equal(await at(frame), 'step-run');
      assert.equal((await outline(frame)).mode, 'side');
      // Folded, it stays folded: from step to step, when the lesson opens again, and once a narrower frame is this wide
      // again.
      await toggle(frame).click();
      assert.equal((await outline(frame)).mode, 'strip');
      await press(frame);
      assert.equal((await outline(frame)).mode, 'strip');
      const openAgain = async (what) => {
        await bridge.sendToolResult(results.quicksort.result);
        await until(() => at(frame), (id) => id === 'step-goal', what);
      };
      await openAgain('the lesson to open again');
      assert.equal((await outline(frame)).mode, 'strip', 'folded, as the student left it');
      await setWidth(tab, frame, 760);
      await setWidth(tab, frame, 1050);
      assert.equal((await outline(frame)).mode, 'strip');
      // Open is kept too.
      await toggle(frame).click();
      assert.equal((await outline(frame)).mode, 'side');
      await openAgain('the lesson to open once more');
      assert.equal((await outline(frame)).mode, 'side', 'open, as the student left it');
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('at 620px, as in a side panel, the rail shows; Contents opens in the card’s place, and a row, Esc, its tool or its main button brings the card back', { timeout: 90000 }, async () => {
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
    assert.deepEqual([folded.mode, folded.contents], ['strip', null]);
    // The card takes the room the rail leaves: the frame's width inside its scrollbar, less the page's padding (16px a
    // side), the rail (48px) and the gap (16px). A step short enough to need no scrollbar leaves its room all the same.
    const inside = await frame.evaluate(() => innerWidth - document.documentElement.clientWidth);
    assert.equal(inside, 15, 'the run is taller than the panel, whose scrollbar takes 15px');
    assert.ok(folded.box.width <= 48, `a narrow rail: ${JSON.stringify(folded.box)}`);
    assert.ok(Math.abs(folded.card.width - (620 - 15 - 96)) <= 1, `the card beside the rail is ${folded.card.width}px wide`);

    // Contents, where the card was; the card waits out of sight.
    await toggle(frame).click();
    const o = await outline(frame);
    assert.deepEqual([o.open, o.card], [true, null]);
    sameTop(o.contents, folded.card, 'Contents, in the card’s place');
    assert.equal((await focused(frame)).step, 'run', 'focus on the step you are on');
    assert.deepEqual(o.rows.map((r) => r.summary).slice(1, -1), lesson.blocks.map((b) => b.summary), 'with room for the summaries');
    assert.deepEqual(o.rows.map((r) => r.said), ['Seen', 'Read', 'You are here', null, null, null, null]);
    assert.equal(await frame.locator('#map-back').innerText().then((t) => t.trim()), 'Back to step 2');
    await shoot(tab, frame, 'outline-panel');

    // A row opens its step.
    await row(frame, 4).click();
    assert.equal(await at(frame), 'step-vs');
    const picked = await outline(frame);
    assert.deepEqual([picked.open, picked.contents], [false, null], 'the card is back once a step is picked');
    sameTop(picked.card, folded.card, 'the card');

    // Esc closes it, and gives the keyboard back to the tool that opened it.
    const closed = async (what) => {
      const { card, contents, open } = await outline(frame);
      assert.deepEqual([contents, open], [null, false], what);
      sameTop(card, folded.card, `${what}: the card`);
      assert.equal(await at(frame), 'step-vs', `${what}: on the same step`);
    };
    await toggle(frame).click();
    assert.ok((await outline(frame)).contents);
    await tab.keyboard.press('Escape');
    await closed('closed by Esc');
    assert.equal((await focused(frame)).id, 'map-btn', 'focus back on the button');
    // So does the tool itself.
    await toggle(frame).click();
    await toggle(frame).click();
    await closed('the same button closes it');
    assert.equal((await focused(frame)).id, 'map-btn');
    // Its main button goes back to the step, and the keyboard to its heading; Enter presses it from Contents' own.
    await toggle(frame).click();
    await frame.locator('#map-back').click();
    await closed('closed by its main button');
    assert.equal((await focused(frame)).id, 'vs-title', 'on with the step');
    // A press in Contents beside its rows and its button does nothing.
    await toggle(frame).click();
    await frame.locator('#map-h').click();
    assert.ok((await outline(frame)).contents, 'still open');
    await tab.keyboard.press('Enter');
    await closed('Enter, with nothing to press under it, presses the main button');
    assert.equal(await label(frame), 'Continue');
    await press(frame);
    assert.equal(await at(frame), 'step-practice', 'the card works again');

    // Contents is for now: the lesson opens again with its card.
    await toggle(frame).click();
    await bridge.sendToolResult(results.quicksort.result);
    await until(() => at(frame), (id) => id === 'step-goal', 'the lesson to open again');
    assert.deepEqual(await outline(frame).then((x) => [x.mode, x.contents, x.open]), ['strip', null, false]);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('in the chat the frame is as tall as Contents needs, and fits the card again once it closes; where the chat caps it, the page brings up the row of the step you are on', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen, setContext } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context }, { width: 717 });
  try {
    await teach(bridge, 'quicksort');
    await opened(frame);
    // The rows with the most to say: the question missed, one of the two problems right, and back on the comparison.
    for (const next of [press, press, onward]) await next(frame);
    await now(frame).locator('.opt').nth(1).click();
    await checkAs(frame, 'Think so');
    await chip(frame, 5).click();
    await now(frame).locator('.answer').fill('15');
    await press(frame);
    await until(() => now(frame).locator('.band').textContent(), (t) => /^Correct/.test(t), 'practice marked right');
    await chip(frame, 4).click();
    const short = await fitted(frame, seen);
    await toggle(frame).click();
    const o = await outline(frame);
    assert.deepEqual(o.rows.map((r) => r.said), ['Seen', 'Read', null, 'Not quite', 'You are here', '1 of 2 tried', null, null]);
    assert.equal(o.rows[5].full.at(-1), '1 of 2 tried · 1 right first time');
    // The frame grows for the rows, which all show, with nothing to scroll to, and ends under them.
    const open = await fitted(frame, seen);
    assert.ok(open.asked >= short.asked + 40, `the frame grows for Contents: ${open.asked}px, from ${short.asked}px`);
    const frameHeight = async () => (await tab.locator('#f').boundingBox()).height;
    await until(frameHeight, (h) => h === open.asked, 'the frame to grow');
    assert.deepEqual([await innerScrolls(frame), o.rows.length, o.rows.every((r) => r.shows)], [[], 8, true]);
    await tab.keyboard.press('Escape');
    const back = await fitted(frame, seen);
    assert.ok(Math.abs(back.asked - short.asked) <= 2, `closed, the frame fits the card again: ${back.asked}px, was ${short.asked}px`);

    // Where the chat caps a view's height under what the rows need, they scroll with the page, and none in a box: the row
    // of the step you are on comes up, here the last.
    await goTo(frame, 7);
    setContext({ containerDimensions: { maxHeight: 460 } });
    await until(frameHeight, (h) => h === 460, 'the frame to be as tall as the cap lets it');
    await toggle(frame).click();
    const capped = await until(
      () => frame.evaluate(() => ({ row: document.querySelector('#map-list [aria-current="step"]').getBoundingClientRect().toJSON(), inner: innerHeight, page: document.documentElement.scrollHeight })),
      ({ row: r, inner }) => r.top >= 0 && r.bottom <= inner,
      'the row of the step you are on to be in view',
    );
    assert.equal(capped.inner, 460);
    assert.ok(capped.page > 500, `the rows go on past the frame: ${capped.page}px`);
    assert.deepEqual(await innerScrolls(frame), []);
    // Its main button is one scroll away, at the end of the page.
    const end = await frame.evaluate(() => {
      scrollTo(0, document.documentElement.scrollHeight);
      return document.getElementById('map-back').getBoundingClientRect().bottom;
    });
    assert.ok(end <= 460, `the main button can be scrolled to: ${end}px`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('at 390px the head has a track of marks in place of the rail, and Contents has the summary lines', { timeout: 60000 }, async () => {
  const phone = { ...INLINE, ...CLAUDE.dark.context, platform: 'mobile', deviceCapabilities: { touch: true, hover: false } };
  const { tab, frame, bridge, seen } = await openHost(CAPS, phone, { width: 390, touch: true });
  try {
    await inChat(tab, 'dark');
    const { lesson } = results.quicksort.result.structuredContent;
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    await press(frame);
    await steady(frame);
    const bar = await outline(frame);
    assert.deepEqual([bar.mode, bar.box, bar.bar], [null, null, true], 'the track of marks, and nothing down the side');
    assert.equal(bar.next, `Next 3 ${lesson.blocks[2].title}`);

    await frame.locator('#segs').click();
    await steady(frame);
    const o = await outline(frame);
    assert.ok(o.contents);
    assert.equal(o.card, null, 'Contents is in place of the card');
    sameTop(o.contents, bar.card, 'Contents');
    assert.deepEqual(o.rows.map((r) => r.summary), [lesson.goal, ...lesson.blocks.map((b) => b.summary), 'Say it back in your own words.'], 'a summary on every row');
    assert.deepEqual(o.rows.map((r) => r.said), ['Seen', 'Read', 'You are here', null, null, null, null], 'and how each went');
    assert.ok(o.rows.every((r) => r.said === null || r.saidAt === 'under'), `under the name, which has the row to itself: ${JSON.stringify(o.rows.map((r) => r.saidAt))}`);
    assert.deepEqual(o.rows.map((r) => r.mark), ['done', 'done', null, null, null, null, null]);
    assert.ok(o.rows.every((r) => r.clear), 'no words run into each other or a mark');
    assert.equal(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'nothing wider than the phone');
    await shoot(tab, frame, 'outline-phone');
    await row(frame, 3).click();
    assert.equal(await at(frame), 'step-check');
    assert.equal((await outline(frame)).contents, null, 'closed once a step is picked');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('back on the opening card, its list has each step’s name whole with its mark at the row’s end, at every width, whatever is down the side', { timeout: 90000 }, async () => {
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
    await onward(frame);
    await now(frame).locator('.opt').nth(1).click();
      await checkAs(frame, 'Think so');
      await chip(frame, 4).click();
    await press(frame);
    assert.equal(await at(frame), 'step-practice');
    await now(frame).locator('.answer').fill('15');
    await press(frame);
    await until(() => now(frame).locator('.band').textContent(), (t) => /^Correct/.test(t), 'practice marked right');
    await chip(frame, 0).click();
    assert.equal(await at(frame), 'step-goal');

    // The list's own row, whatever is beside the card: the number, the name over as many lines as it needs, and at the end
    // the mark of a step that has one. What the step is for and how it went are in its tooltip.
    const went = ['read', 'not run yet', '0 of 1 right first time · 1 back in Review', 'read', '1 of 2 tried · 1 right first time'];
    for (const [px, mode] of [[1200, 'side'], [1050, 'side'], [760, 'strip'], [620, 'strip'], [390, null]]) {
      await setWidth(tab, frame, px);
      const what = `${px}px, ${mode ?? 'nothing down the side'}`;
      const o = await outline(frame);
      assert.equal(o.mode, mode, what);
      const plan = await now(frame).locator('.plan button').evaluateAll((all) =>
        all.map((b) => {
          const [n, t, mark] = ['.n', '.t', '.disc'].map((part) => b.querySelector(part));
          const r = (e) => e.getBoundingClientRect();
          return {
            n: n.textContent,
            whole: t.scrollWidth <= t.clientWidth + 1 && getComputedStyle(t).textOverflow !== 'ellipsis' && r(t).height > 0 && r(t).left >= r(n).right - 0.5,
            mark: mark?.className.replace(/^disc\s*/, '') ?? null,
            atEnd: !mark || (r(mark).left >= r(t).right - 0.5 && Math.abs(r(b).right - parseFloat(getComputedStyle(b).paddingRight) - r(mark).right) <= 1),
            tip: b.title.split('\n'),
          };
        }),
      );
      assert.deepEqual(plan.map((r) => r.n), lesson.blocks.map((_, k) => String(k + 1)), what);
      assert.ok(plan.every((r) => r.whole), `${what}: each name whole, after its number: ${JSON.stringify(plan)}`);
      assert.deepEqual(plan.map((r) => r.mark), ['done', null, 'wrong', 'done', null], `${what}: the mark of every step that has one`);
      assert.ok(plan.every((r) => r.atEnd), `${what}: at the row’s end: ${JSON.stringify(plan)}`);
      assert.deepEqual(plan.map((r) => r.tip), lesson.blocks.map((b, k) => [b.summary, went[k]]), `${what}: what each step is for, and how it went`);
      // What is down the side has the same marks. (The goal is open again, so it has its own there, too.)
      if (mode) assert.deepEqual(o.side.map((r) => r.mark), ['done', ...plan.map((r) => r.mark), null, null], what);
      if (px === 760) await shoot(tab, frame, 'outline-goal');
    }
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

test('a 12-step lesson with review cards: in the chat the rail and the outline show the steps round the one you are on and count the rest; an end of the rail opens Contents, which shows them all', { timeout: 120000 }, async () => {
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
    const all = (await outline(frame)).side;
    assert.deepEqual([all.length, all.at(-2).name, all.at(-2).called], [15, 'Review', 'Review, 10 to go over'], 'the goal, 12 steps, one row for the review of 10, and the recap');

    // What shows down the side: a run of neighbours, whole, with the step you are on among them, and at each end how many
    // more there are, if any. It does not scroll, and makes the page no taller than the open card needs, or ten rows of
    // its own beside a shorter card.
    const holds = async (what, mode, [above, below]) => {
      const fit = await fitted(frame, seen);
      const o = await outline(frame);
      assert.equal(o.mode, mode, what);
      const shown = o.side.flatMap((r, k) => (r.shows ? [k] : []));
      assert.deepEqual(shown, shown.map((_, j) => shown[0] + j), `${what}: neighbours`);
      assert.ok(o.side.some((r) => r.here && r.shows), `${what}: the step you are on is in view`);
      assert.deepEqual(o.ends, [shown[0] ? `+${shown[0]}` : null, shown.at(-1) < 14 ? `+${14 - shown.at(-1)}` : null], `${what}: how many more at each end`);
      assert.deepEqual(o.ends.map(Boolean), [above, below], what);
      const pitch = await frame.evaluate(() => [...document.querySelectorAll('#chips > li')].find((li) => !li.hidden).offsetHeight);
      const head = (await toggle(frame).evaluate((e) => e.offsetHeight)) + 4;
      if (fit.needs > fit.card) assert.ok(o.box.height <= head + 10 * pitch, `${what}: no taller than its ten rows beside a short card (${o.box.height}px)`);
      assert.ok(shown.length >= 5, `${what}: ${shown.length} steps show`);
      assert.deepEqual(await innerScrolls(frame), [], what);
      return { o, shown };
    };
    await holds('on a review card', 'strip', [true, false]);
    await goTo(frame, 1);
    assert.equal(await at(frame), `step-${blocks[0].id}`);
    const { shown } = await holds('on the first step', 'strip', [false, true]);
    // The end's count opens Contents on the first step it counts, with the keyboard on it; Esc gives it back to the end.
    await frame.locator('#more-down').click();
    const o = await outline(frame);
    assert.ok(o.contents && o.open);
    assert.equal(o.rows.length, 15);
    assert.equal((await focused(frame)).step, o.rows[shown.at(-1) + 1].step, 'on the first step out of sight');
    await fitted(frame, seen);
    assert.deepEqual(await innerScrolls(frame), [], 'all the rows, with nothing to scroll in a box');
    // Each step skipped says so, and in full how much of it and that it comes back; a step not opened says nothing.
    for (const b of checks) {
      const r = o.rows[blocks.indexOf(b) + 1];
      assert.deepEqual([r.mark, r.said], ['unsure', 'Skipped'], b.id);
      assert.match(r.full.at(-1), /^\d+ skipped · \d+ back in Review$/, `how ${b.id} went`);
    }
    assert.deepEqual([o.rows[12].mark, o.rows[12].said, o.rows[12].full.at(-1)], ['unsure', 'Skipped', 'skipped'], 'the cards, skipped');
    const opened1 = [0, 1, ...checks.map((b) => blocks.indexOf(b) + 1), 12];
    assert.deepEqual(o.rows.map((r, k) => (r.said || r.mark ? k : null)).filter((k) => k !== null), opened1, 'and the steps not opened, the review and the recap say nothing more');
    assert.ok(o.rows.every((r) => r.clear), 'no words run into each other or a mark');
    await tab.keyboard.press('Escape');
    assert.deepEqual([(await outline(frame)).contents, (await focused(frame)).id], [null, 'more-down']);
    // In the middle both ends are cut. Beside the recap, a card as tall as all of them, neither is.
    await goTo(frame, 7);
    await holds('half way', 'strip', [true, true]);
    await goTo(frame, 14);
    assert.equal(await at(frame), 'step-recap');
    await holds('on the recap', 'strip', [false, false]);

    // The outline in a frame wide enough for it, held to the same: all of it beside the recap, and beside a shorter card as
    // much as the card is tall, or ten rows. Its ends show the steps they count, with the keyboard on the nearest.
    await setWidth(tab, frame, 1060);
    await holds('the outline, on the recap', 'side', [false, false]);
    await chip(frame, 13).click();
    assert.equal(await at(frame), `step-${checks[0].id}-0-review`, 'the review’s row opens the first card that waits');
    const review = await holds('the outline, on a review card', 'side', [true, false]);
    await frame.locator('#more-up').click();
    assert.equal((await focused(frame)).step, review.o.side[review.shown[0] - 1].step);
    const moved = await outline(frame);
    assert.equal(moved.mode, 'side');
    assert.ok(moved.side[review.shown[0] - 1].shows && moved.ends[1], `the rows above show, and the end below counts what gave them room: ${JSON.stringify(moved.ends)}`);
    assert.equal(await at(frame), `step-${checks[0].id}-0-review`, 'and the card stays');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('marks, "You are here", Esc and focus: Contents and the outline show each step as its number does, on a phone and beside the card', { timeout: 90000 }, async () => {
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
    await chip(frame, quiz + 1).click();
    await steady(frame);
    const wrong = blocks[quiz].questions[0].answer === 0 ? 1 : 0;
    await now(frame).locator('.opt').nth(wrong).click();
    await checkAs(frame, 'Sure');
    await press(frame);
    await now(frame).locator('.opt').nth(wrong).click();
    await press(frame);
    while ((await at(frame)) !== 'step-practice') await press(frame);
    await now(frame).locator('.answer').fill('15');
    await press(frame);
    await until(() => now(frame).locator('.band').textContent(), (t) => /^Correct/.test(t), 'practice marked right');

    const marks = ['done', 'done', null, 'wrong', 'done', null, null, null];
    const words = ['seen', 'read', 'not started', 'not quite', 'read', '', '1 to go over', 'not started'];
    assert.deepEqual((await outline(frame)).side.map((r) => r.mark), marks);
    for (const [px, opens, mode] of [[1060, null, 'side'], [620, '#map-btn', 'strip'], [390, '#segs', null]]) {
      await setWidth(tab, frame, px);
      if (opens) {
        const opener = frame.locator(opens);
        assert.equal(await opener.getAttribute('aria-expanded'), 'false', `${px}px: closed`);
        await opener.click();
        assert.equal(await opener.getAttribute('aria-expanded'), 'true');
      }
      const o = await outline(frame);
      assert.equal(o.mode, mode, `${px}px`);
      const all = opens ? o.rows : o.side;
      assert.deepEqual(all.map((r) => r.mark), marks, `${px}px: each mark as its number has it`);
      assert.ok(all.every((r) => r.clear), `${px}px: no mark has words run into it`);
      assert.deepEqual(all.map((r) => r.here), all.map((_, k) => k === 5), `${px}px: the step you are on`);
      // How each went is in its row's name, for a screen reader, and in Contents beside it for the eye.
      assert.deepEqual(all.map((r) => r.called), ['Goal', ...blocks.map((b, k) => `Step ${k + 1}: ${b.title}`), 'Review', 'Recap'].map((name, k) => (words[k] ? `${name}, ${words[k]}` : name)), `${px}px`);
      assert.equal(all[3].full.at(-1), '0 of 1 right first time · 1 back in Review', `${px}px`);
      if (!opens) {
        // Beside the card, Esc leaves the outline be.
        await toggle(frame).focus();
        await tab.keyboard.press('Escape');
        assert.equal((await outline(frame)).mode, 'side');
        continue;
      }
      assert.deepEqual(all.map((r) => r.said), ['Seen', 'Read', null, 'Not quite', 'Read', 'You are here', null, null], `${px}px`);
      assert.equal((await focused(frame)).here, true, `${px}px: focus on the step you are on`);
      // Esc closes it, and gives the keyboard back.
      await tab.keyboard.press('Escape');
      assert.equal((await focused(frame)).id, opens.slice(1), `${px}px: focus back on the button`);
      assert.equal((await outline(frame)).contents, null, `${px}px: closed`);
      assert.equal(await frame.locator(opens).getAttribute('aria-expanded'), 'false');
    }
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a step’s row says how it went: a check answered, the review, a step to look at again', { timeout: 90000 }, async () => {
  const host = await openHost(CAPS, FILLED, { width: 1200 });
  const { tab, frame, bridge, seen } = host;
  try {
    await windowed(host, { width: 1200, height: 800 });
    // Each row's mark and all it says of how its step went (its tooltip's lines past its name and summary); the row of the
    // step you are on says no more there. A row the steps' own list leaves out has none.
    const went = async () => (await outline(frame)).side.map((r) => [r.mark, r.full[2] ?? null]);
    const word = async () => (await outline(frame)).side.map((r) => r.called.split(', ').at(-1));

    // Quicksort: the idea read, the run walked past, the question right, the comparison read, one problem right and
    // one missed.
    const quick = results.quicksort.result.structuredContent.lesson;
    await teach(bridge, 'quicksort');
    await opened(frame);
    for (const next of [press, press, onward]) await next(frame);
    assert.equal(await at(frame), 'step-check');
    await now(frame).locator('.opt').nth(quick.blocks[2].questions[0].answer).click();
    await checkAs(frame, 'Sure');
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
    // Back on the comparison: the question says it went right, and the practice what became of its two problems.
    await chip(frame, 4).click();
    const rows = [['done', null], ['done', 'read'], [null, 'not run yet'], ['right', '1 of 1 right first time'], ['done', null], ['wrong', '1 of 2 right first time · 1 back in Review'], [null, null], [null, 'not started']];
    assert.deepEqual(await went(), rows);
    assert.deepEqual((await word()).filter((_, k) => [3, 5].includes(k)), ['correct', 'not quite']);
    // In a window 800px tall all eight rows show: nothing to scroll to, and no end cut short.
    const o = await outline(frame);
    assert.deepEqual([o.side.every((r) => r.shows), o.ends, await innerScrolls(frame)], [true, [null, null], []]);
    // The review's row goes to its card. That skipped, it says so, and the practice that the problem is still to put
    // right. The recap, opened and left, sums up the others and has a result of its own to tell.
    await chip(frame, 6).click();
    assert.equal(await at(frame), 'step-practice-1-review');
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.equal(await at(frame), 'step-recap');
    await chip(frame, 4).click();
    const after = await went();
    assert.deepEqual(after[5], ['wrong', '1 of 2 right first time · 1 still to put right']);
    assert.deepEqual([after[6][0], (await word())[6]], ['unsure', 'skipped'], 'the review');
    assert.deepEqual([after[7][0], (await word())[7]], ['done', 'seen'], 'the recap');
    assert.equal((await outline(frame)).side[7].full.at(-1), 'questions: 1 of 1 right first time; practice problems: 1 of 2 right first time', 'with the lesson’s score so far under the pointer');

    // The balisong lesson: its how-to with two of its four steps seen, and its Try it skipped. Not a check, but a step
    // to look at again, so its row says why.
    const bali = results['balisong-y2k'].result.structuredContent.lesson;
    const how = bali.blocks.findIndex((b) => b.type === 'steps');
    await teach(bridge, 'balisong-y2k');
    await until(() => frame.locator('#title').textContent(), (t) => t === bali.topic, 'the balisong lesson');
    await press(frame);
    await chip(frame, how + 1).click();
    await now(frame).locator('.step-list button').last().click();
    await press(frame);
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.equal(await at(frame), `step-${bali.blocks[how + 1].id}`, 'Skip moves on');
    assert.deepEqual((await went())[how + 1], ['unsure', `2 of ${bali.blocks[how].items.length} seen · Try it skipped`]);
    assert.equal((await word())[how + 1], 'Try it skipped');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a name too long for its row ends in "…" beside the card and has the whole of it under the pointer; on a phone it takes the lines it needs, clear of its mark', { timeout: 60000 }, async () => {
  const host = await openHost(CAPS, FILLED, { width: 1200 });
  const { tab, frame, bridge, seen } = host;
  try {
    await windowed(host, { width: 1200, height: 800 });
    // The first step's name is one word, longer than a row is wide, and the second's a line and a half.
    const lesson = structuredClone(results.quicksort.result.structuredContent.lesson);
    lesson.blocks[0].title = 'Partitioningaroundthelastitemasthepivot';
    lesson.blocks[1].title = 'Watch each and every pivot land in its own place, move by move';
    const names = lesson.blocks.slice(0, 2).map((b) => b.title);
    await bridge.sendToolResult(withLesson('quicksort', lesson));
    await opened(frame);
    await press(frame);
    await press(frame);
    await press(frame);
    // Where a list's first two names and their marks are, how many lines each takes, and whether it is cut.
    const where = (list) =>
      frame.evaluate((sel) => [...document.querySelectorAll(sel)].slice(1, 3).map((r) => {
        const [t, disc] = [r.querySelector('.t'), r.querySelector('.disc')];
        const words = document.createRange();
        words.selectNodeContents(t);
        return { lines: new Set([...words.getClientRects()].map((l) => Math.round(l.top))).size, cut: t.scrollWidth > t.clientWidth && getComputedStyle(t).textOverflow === 'ellipsis', clear: !disc || t.getBoundingClientRect().right <= disc.getBoundingClientRect().left, sideways: r.scrollWidth - r.clientWidth };
      }), list);
    assert.deepEqual(await where('#chips .chip'), [{ lines: 1, cut: true, clear: true, sideways: 0 }, { lines: 1, cut: true, clear: true, sideways: 0 }], 'beside the card');
    assert.deepEqual((await outline(frame)).side.slice(1, 3).map((r) => r.full[0]), names, 'whole in the tooltip');
    await tab.setViewportSize({ width: 390, height: 800 });
    await setWidth(tab, frame, 390);
    await frame.locator('#segs').click();
    const phone = await where('#map-list .map-row');
    assert.ok(phone.every((r) => r.lines >= 2 && !r.cut && r.clear && r.sideways <= 0), `on a phone: ${JSON.stringify(phone)}`);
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
    await windowed(host, { width: 1200, height: 1000 });
    const lines = async () => (await outline(frame)).side.map((r) => r.summary).slice(1, -1);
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
    assert.equal((await outline(frame)).side.length, quick.blocks.length + 2, 'no block left out');
    await chip(frame, 3).click();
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
    const made = [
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
    ];
    assert.deepEqual(await lines(), made);
    // The opening card's list has the lines too, in its tooltips.
    await chip(frame, 0).click();
    assert.deepEqual(await now(frame).locator('.plan button').evaluateAll((rows) => rows.map((b) => b.title.split('\n')[0])), made);
    assert.deepEqual(seen.errors.filter((e) => !/jsdelivr|Failed to load resource|ERR_FAILED/.test(e)), []);
  } finally {
    await tab.close();
  }
});

test('the rail’s numbers are easy to tap on a touch screen, close together with a mouse, and a focus ring shows whole', { timeout: 60000 }, async () => {
  for (const touch of [true, false]) {
    const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.light.context }, { width: 600, touch });
    try {
      await teach(bridge, 'quicksort');
      await opened(frame);
      await press(frame);
      // Once the chat has made the frame as tall as the page, where a tap lands, up and down the middle of the rail: each
      // number answers across its own row, and nothing else does.
      await until(() => frame.evaluate(() => innerHeight >= document.documentElement.scrollHeight), Boolean, 'the frame to show the whole page');
      const taps = await frame.evaluate(() => {
        const chips = [...document.querySelectorAll('#chips .chip')].filter((c) => c.checkVisibility());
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

      // A number's focus ring fits inside the rail, so none of it is cut off.
      await toggle(frame).focus();
      await tab.keyboard.press('Tab');
      const ring = await frame.evaluate(() => {
        const chip = document.activeElement;
        const rail = document.getElementById('chips').getBoundingClientRect();
        const r = chip.getBoundingClientRect();
        const s = getComputedStyle(chip);
        const out = parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset);
        return { chip: chip.classList.contains('chip'), visible: chip.matches(':focus-visible'), room: Math.min(r.top - rail.top, rail.bottom - r.bottom, r.left - rail.left, rail.right - r.right) - out };
      });
      assert.ok(ring.chip && ring.visible, JSON.stringify(ring));
      assert.ok(ring.room >= 0, `the ring fits round the number: ${JSON.stringify(ring)}`);
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('Ask, full screen and settings sit beside the title, and Alt+← and → go back and on', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS, INLINE);
  try {
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    const where = await frame.evaluate(() => {
      const r = (id) => document.getElementById(id).getBoundingClientRect();
      const title = document.getElementById('title').getClientRects()[0];
      return { title: { top: title.top, bottom: title.bottom, right: title.right }, ask: r('ask-btn'), full: r('full-btn'), settings: r('settings-btn'), card: document.querySelector('.step[data-state="now"] .cell').getBoundingClientRect().right };
    });
    for (const b of [where.ask, where.full, where.settings]) {
      assert.ok(b.width > 0 && b.left > where.title.right, 'to the right of the title');
      assert.ok(b.top < where.title.bottom && b.bottom > where.title.top, `level with the title’s first line: ${JSON.stringify(where)}`);
    }
    assert.ok(Math.abs(where.settings.right - where.card) <= 1, 'ending where the card ends');
    assert.equal(await frame.getByRole('button', { name: 'Expand' }).count(), 1, 'one full screen button');
    // Settings open in the card's place, and the same button brings the card back.
    await frame.locator('#settings-btn').click();
    assert.deepEqual([await frame.locator('#settings').isVisible(), await now(frame).isVisible()], [true, false]);
    await frame.locator('#settings-btn').click();
    assert.deepEqual([await frame.locator('#settings').isVisible(), await now(frame).isVisible()], [false, true]);

    // No arrows to press: Alt+← and → go back and on from the card. Down the side the arrows are the steps' own: they
    // move between them, and Enter opens one, while Alt+→ there does nothing.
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
    assert.equal(await at(frame), 'step-run', 'Alt+→ on a number acts there only');
    await tab.keyboard.press('ArrowDown');
    await tab.keyboard.press('Enter');
    assert.equal(await at(frame), 'step-check', 'the numbers’ own arrow, then Enter');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('the 3D steps card and the algorithm run fit the card at its narrowest beside the outline (1050px) and beside the rail (600px)', { timeout: 90000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context }, { width: 1050 });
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
      ['balisong-y2k', 'how', async (px) => {
        const rig = await now(frame).locator('.steps-rig .rig-canvas').boundingBox();
        const list = await now(frame).locator('.step-list').boundingBox();
        assert.ok(rig && rig.width >= 180, `the 3D model has room at ${px}px: ${JSON.stringify(rig)}`);
        assert.ok(list.x >= rig.x + rig.width, `with the steps beside it at ${px}px`);
        assert.ok(list.width >= 200, `and the steps have room to read at ${px}px: ${list.width}px`);
      }],
    ]) {
      await setWidth(tab, frame, 1050);
      await teach(bridge, name);
      await until(() => frame.locator('#title').textContent(), (t) => t === results[name].args.lesson.topic, `the ${name} lesson`);
      await press(frame);
      const k = results[name].args.lesson.blocks.findIndex((b) => b.id === id);
      await chip(frame, k + 1).click();
      assert.equal(await at(frame), `step-${id}`);
      for (const [px, mode, card] of [[600, 'strip', 504], [1050, 'side', 602]]) {
        await setWidth(tab, frame, px);
        const s = await spill();
        assert.deepEqual([(await outline(frame)).mode, s.card], [mode, card], `${name}: the card at ${px}px`);
        assert.deepEqual(s.out, [], `${name}: nothing runs out of the card at ${px}px`);
        assert.ok(s.sideways <= 0, `${name}: the page does not scroll sideways at ${px}px`);
        await check(px);
      }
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
    await chip(frame, 5).click();
    await until(() => frame.evaluate(() => scrollY), (y) => y > 200, 'the page to scroll to the card');
    assert.ok(await frame.evaluate(() => document.getElementById('step-practice').getBoundingClientRect().top < innerHeight / 2), 'the practice card has come up');
    const stuck = await outline(frame);
    assert.ok(stuck.box.top >= 0 && stuck.box.bottom <= 700, `the outline is still in view: ${JSON.stringify(stuck.box)}`);
    assert.deepEqual(stuck.side.map((r) => r.here), stuck.side.map((_, k) => k === 5));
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
    assert.ok(alone.side.every((r) => r.summary), 'with its summaries');
    assert.ok(alone.box.height > alone.card.height, `as tall as its rows need, not held to the card: ${alone.box.height}px beside a ${alone.card.height}px card`);
    assert.ok(alone.box.bottom <= 700, 'and inside the window');
    await page.setViewportSize({ width: 700, height: 700 });
    await until(async () => (await outline(page)).mode, (m) => m === 'strip', 'the rail in a narrower window');
    await page.setViewportSize({ width: 500, height: 700 });
    await until(async () => (await outline(page)).mode, (m) => m === null, 'nothing down the side in a narrow window');
    assert.ok((await outline(page)).bar, 'the track of marks in the head instead');
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});
