// npm run test:host (with the other page-tests/host*.js files)
//
// The lesson's look inside Claude's chat. The stand-in host here sends Claude's own colour tokens, light and dark, and
// paints the chat behind the frame, so the page is seen as a student sees it: no scrollbar of its own, an opening card
// that fits in one view, and cards with no fill that read as part of the conversation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { useHost, results, openHost as open, until, now, press, opened, SHOTS, claude, CHATS, paintChat, PHOTOS, mediaFor, show, fitted, lowContrast, hostColours, goTo, everyStep, snap, saveSheet } from './harness.js';

useHost(['quicksort', 'balisong-y2k', 'python-basics']);

async function openHost(...args) {
  const host = await open(...args);
  host.tab.setDefaultTimeout(10000);
  return host;
}

const CAPS = { updateModelContext: { text: {} }, message: { text: {} } };
const FULL = { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'] };

// The lesson in the owner's screenshot, as its opening card shows it: this topic and goal over an example's steps.
const DUCKS = { topic: 'Ducklings: from egg to flight, and imprinting', goal: 'Explain why a newly hatched duckling follows its mother, and predict who it will follow when things go differently.', level: 'beginner' };
const teach = (host, options = {}) => show(host, { photo: 'landscape', lesson: DUCKS, ...options });
// The frame's own scrollbar: how much of the frame's width it takes, and whether the page is taller than the frame.
const scrolling = (frame) =>
  frame.evaluate(() => ({ frame: innerWidth, inside: document.documentElement.clientWidth, page: document.documentElement.scrollHeight, view: innerHeight, at: Math.round(scrollY) }));

test('inline, a wide photo on the opening card leaves no scrollbar: the page asks for its true height', { timeout: 60000 }, async () => {
  const host = await openHost(CAPS, { ...FULL, ...claude('dark') }, { width: 717 });
  const { tab, frame, seen } = host;
  try {
    await paintChat(tab, 'dark');
    await teach(host);
    await fitted(tab, frame, seen);
    const s = await scrolling(frame);
    assert.equal(s.frame, 717);
    assert.equal(s.inside, s.frame, `no scrollbar takes room in the frame: ${JSON.stringify(s)}`);
    assert.ok(s.page <= s.view, `the frame is as tall as the page: ${JSON.stringify(s)}`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('where a host caps the frame, the page still scrolls by wheel, touch and keys', { timeout: 60000 }, async () => {
  const cap = 300;
  const host = await openHost(CAPS, { ...FULL, ...claude('dark'), containerDimensions: { maxHeight: cap } }, { width: 717, touch: true });
  const { tab, frame, seen } = host;
  try {
    await paintChat(tab, 'dark');
    await teach(host);
    await fitted(tab, frame, seen, cap);
    const start = await scrolling(frame);
    assert.equal(start.inside, start.frame, `no scrollbar takes room in the frame: ${JSON.stringify(start)}`);
    assert.ok(start.page > start.view + 100 && start.view === cap, `the page is taller than the capped frame: ${JSON.stringify(start)}`);
    // Each way moves the page, which comes to rest and is put back at its top for the next.
    const y = () => frame.evaluate(() => Math.round(scrollY));
    const scrollsBy = async (how, move) => {
      await move();
      await until(y, (at) => at > 0, `the page to scroll by ${how}`);
      let last = -1;
      await until(async () => [last, (last = await y())], ([was, at]) => was === at, `the page to come to rest after ${how}`);
      await frame.evaluate(() => scrollTo(0, 0));
      assert.equal(await y(), 0);
      return last;
    };
    await scrollsBy('wheel', async () => {
      await tab.mouse.move(300, 150);
      await tab.mouse.wheel(0, 120);
    });
    // A finger dragged up the screen.
    const cdp = await tab.context().newCDPSession(tab);
    const finger = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at === undefined ? [] : [{ x: 300, y: at }] });
    await scrollsBy('touch', async () => {
      await finger('touchStart', 220);
      for (let at = 208; at >= 100; at -= 12) await finger('touchMove', at);
      await finger('touchEnd');
    });
    await frame.locator('#goal-title').focus();
    await scrollsBy('Page Down', () => tab.keyboard.press('PageDown'));
    const foot = await scrollsBy('End', () => tab.keyboard.press('End'));
    assert.ok(foot >= start.page - start.view - 1, `End reaches the foot of the page: ${foot}px of ${start.page - start.view}px`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// The chat's window as the owner had it when the lesson first opened in Claude: the frame this wide, and this much of
// it in view.
const OWNER = { width: 717, height: 700 };
// What the student sees in the window, saved when SHOTS names a folder.
const shootWindow = async (tab, name) => {
  if (!SHOTS) return;
  await tab.evaluate(() => scrollTo(0, 0));
  await tab.screenshot({ path: join(SHOTS, `${name}.png`) });
};
// The parts of the opening card, each as its box in the window (null for one that does not show), and its steps, a box a
// row.
const opening = async (frame) => {
  const card = frame.locator('#cell-goal');
  const parts = { card, goal: card.locator('#goal-title'), photo: card.locator('.photo img'), caption: card.locator('.photo figcaption'), stepsLine: card.locator('.plan-h'), testMe: card.getByRole('button', { name: 'Test me first' }), showMe: card.locator('[data-primary]') };
  const boxes = {};
  for (const [name, part] of Object.entries(parts)) boxes[name] = (await part.count()) && (await part.isVisible()) ? await part.boundingBox() : null;
  boxes.steps = [];
  for (const row of await card.locator('.plan .btn-row').all()) if (await row.isVisible()) boxes.steps.push(await row.boundingBox());
  return boxes;
};
const right = (b) => b.x + b.width;
const bottom = (b) => b.y + b.height;
const IN_VIEW = ['goal', 'stepsLine', 'testMe', 'showMe'];
// Every step by name, count of them, and the parts above.
const assertInView = (boxes, { height }, count, what) => {
  assert.equal(boxes.steps.length, count, `${what}: every step is listed`);
  const parts = [...IN_VIEW.map((name) => [name, boxes[name]]), ...boxes.steps.map((row, i) => [`step ${i + 1}`, row])];
  for (const [name, box] of parts) assert.ok(box && box.y >= 0 && bottom(box) <= height, `${what}: ${name} is in view: ${JSON.stringify(box)}`);
};
// The goal runs across the card; 16px under it the photo stands beside the steps, its top level with the line over them.
const assertBeside = (boxes, what) => {
  const { goal, photo, stepsLine, steps } = boxes;
  assert.ok(Math.abs(photo.y - bottom(goal) - 16) <= 0.5 && Math.abs(photo.y - stepsLine.y) <= 0.5, `${what}: the photo is under the goal, level with the line over the steps: ${JSON.stringify({ goal, photo, stepsLine })}`);
  assert.ok(steps.length > 0 && [stepsLine, ...steps].every((b) => right(b) <= photo.x - 12 + 0.5), `${what}: the steps are beside it, clear of it: ${JSON.stringify({ photo, stepsLine, steps })}`);
};
// The steps have the card to themselves: each row runs from side to side, 12px into its padding.
const assertAcross = ({ card, steps }, what) => {
  const edge = 1 + 24 - 12;
  assert.ok(steps.length > 0 && steps.every((row) => Math.abs(row.x - card.x - edge) <= 0.5 && Math.abs(right(card) - right(row) - edge) <= 0.5), `${what}: the steps run across the card: ${JSON.stringify({ card, steps })}`);
};

test("the opening card fits in one view at the owner's size, with the photo beside the steps, in Claude's dark and light looks", { timeout: 60000 }, async () => {
  for (const theme of ['dark', 'light']) {
    const host = await openHost(CAPS, { ...FULL, ...claude(theme) }, { width: OWNER.width });
    const { tab, frame, seen } = host;
    try {
      await tab.setViewportSize(OWNER);
      await paintChat(tab, theme);
      const lesson = await teach(host);
      const { asked } = await fitted(tab, frame, seen);
      const boxes = await opening(frame);
      assertBeside(boxes, theme);
      assertInView(boxes, OWNER, lesson.blocks.length, theme);
      assert.ok(asked <= OWNER.height, `${theme}: the whole card is in view: the page asks for ${asked}px`);
      const s = await scrolling(frame);
      assert.ok(s.inside === OWNER.width && s.page <= s.view, `${theme}: no scrollbar: ${JSON.stringify(s)}`);
      await shootWindow(tab, theme === 'dark' ? 'look' : 'look-light');
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

// The frame's width, as a chat column or a phone would give it.
const width = async (tab, frame, px) => {
  await tab.evaluate((w) => (document.getElementById('f').style.width = `${w}px`), px);
  await until(() => frame.evaluate(() => innerWidth), (w) => w === px, `the frame to be ${px}px wide`);
};
const SHAPE = Object.fromEntries(Object.entries(PHOTOS).map(([name, [w, h]]) => [name, w / h]));
// The photo is drawn in its own shape: nothing is cut off it and no band shows beside it.
const assertWhole = (photo, shape, what) => assert.ok(Math.abs(photo.width / photo.height - SHAPE[shape]) < 0.02, `${what}: the photo keeps its shape: ${JSON.stringify(photo)}`);

test('the goal photo is beside the steps at 720px and at 600px, over them and held to 240px at 390px, and beside them in full screen', { timeout: 60000 }, async () => {
  for (const shape of ['landscape', 'portrait']) {
    const host = await openHost(CAPS, { ...FULL, ...claude('dark') }, { width: 720 });
    const { tab, frame, seen } = host;
    try {
      await paintChat(tab, 'dark');
      await teach(host, { photo: shape });
      await fitted(tab, frame, seen);
      const wide = await opening(frame);
      assertBeside(wide, `${shape}, 720px`);
      assertWhole(wide.photo, shape, `${shape}, 720px`);
      assert.ok(wide.photo.height <= 240.5 && wide.photo.width <= 248.5 && right(wide.photo) <= right(wide.card), `${shape}, 720px: ${JSON.stringify(wide.photo)}`);

      // Beside it while the card has the room: in a frame 600px wide, not in one a little narrower.
      await width(tab, frame, 600);
      assertBeside(await opening(frame), `${shape}, 600px`);
      await width(tab, frame, 580);
      const narrow = await opening(frame);
      assert.ok(narrow.photo.y >= bottom(narrow.goal) && narrow.stepsLine.y >= bottom(narrow.caption), `${shape}, 580px: the photo is under the goal, over the steps line: ${JSON.stringify(narrow)}`);

      await width(tab, frame, 390);
      await fitted(tab, frame, seen);
      const phone = await opening(frame);
      assert.ok(phone.photo.y >= bottom(phone.goal) && phone.stepsLine.y >= bottom(phone.caption), `${shape}, 390px: the photo is under the goal, over the steps line: ${JSON.stringify(phone)}`);
      assertWhole(phone.photo, shape, `${shape}, 390px`);
      assert.ok(phone.photo.x === phone.stepsLine.x && right(phone.photo) <= right(phone.stepsLine) + 0.5, `${shape}, 390px: the photo is no wider than the card's text: ${JSON.stringify(phone)}`);
      // A wide photo takes the card's width, well under the cap; a tall one is held to it.
      if (shape === 'landscape') assert.ok(Math.abs(phone.photo.width - phone.stepsLine.width) <= 0.5 && phone.photo.height < 200, JSON.stringify(phone.photo));
      else assert.ok(Math.abs(phone.photo.height - 240) <= 0.5, `a tall photo is 240px tall: ${JSON.stringify(phone.photo)}`);

      // Full screen lays the card out as the chat does.
      await width(tab, frame, 720);
      await frame.locator('#full-btn').click();
      await until(() => frame.evaluate(() => document.documentElement.dataset.display), (d) => d === 'fullscreen', 'full screen');
      const full = await opening(frame);
      assertBeside(full, `${shape}, full screen`);
      assertWhole(full.photo, shape, `${shape}, full screen`);
      assert.deepEqual([full.photo.width, full.photo.height], [wide.photo.width, wide.photo.height], `${shape}: as large in full screen as in the chat`);
      // And it starts in Claude's look there, a card with no fill, until the student picks a style.
      const look = await frame.evaluate(() => ({ style: document.documentElement.dataset.style, card: getComputedStyle(document.getElementById('cell-goal')).backgroundColor }));
      assert.deepEqual(look, { style: 'claude', card: 'rgba(0, 0, 0, 0)' }, `${shape}, full screen`);
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test("a tall photo, no photo and a photo that does not load each leave the opening card in one view at the owner's size", { timeout: 60000 }, async () => {
  // A tall photo: beside the steps, in its own shape, with the buttons in view.
  const tall = await openHost(CAPS, { ...FULL, ...claude('dark') }, { width: OWNER.width });
  try {
    await tall.tab.setViewportSize(OWNER);
    await paintChat(tall.tab, 'dark');
    const lesson = await teach(tall, { photo: 'portrait' });
    const { asked } = await fitted(tall.tab, tall.frame, tall.seen);
    const boxes = await opening(tall.frame);
    assertBeside(boxes, 'a tall photo');
    assertWhole(boxes.photo, 'portrait', 'a tall photo');
    assertInView(boxes, OWNER, lesson.blocks.length, 'a tall photo');
    assert.ok(asked <= OWNER.height, `a tall photo: the page asks for ${asked}px`);
    // It stands at the start of its column, over its caption, and the column ends where the main button does.
    assert.ok(boxes.photo.x === boxes.caption.x && boxes.caption.width === 248 && Math.abs(right(boxes.caption) - right(boxes.showMe)) <= 0.5, `a tall photo, in its column: ${JSON.stringify(boxes)}`);
    assert.deepEqual(tall.seen.errors, []);
  } finally {
    await tall.tab.close();
  }

  // No photo: the steps have the card to themselves.
  const none = await openHost(CAPS, { ...FULL, ...claude('dark') }, { width: OWNER.width });
  let plain;
  try {
    await none.tab.setViewportSize(OWNER);
    await paintChat(none.tab, 'dark');
    const lesson = await teach(none, { photo: null });
    plain = await fitted(none.tab, none.frame, none.seen);
    const boxes = await opening(none.frame);
    assert.equal(boxes.photo, null);
    assertAcross(boxes, 'no photo');
    assertInView(boxes, OWNER, lesson.blocks.length, 'no photo');
    assert.deepEqual(none.seen.errors, []);
  } finally {
    await none.tab.close();
  }

  // A photo that does not load: the card is laid out for it, then as if there were none.
  const gone = await openHost(CAPS, { ...FULL, ...claude('dark') }, { width: OWNER.width });
  try {
    const { tab, frame, bridge, seen } = gone;
    await tab.setViewportSize(OWNER);
    await paintChat(tab, 'dark');
    let fail;
    const failing = new Promise((resolve) => (fail = resolve));
    await tab.route(/upload\.wikimedia\.org/, async (route) => {
      await failing;
      await route.abort();
    });
    const { args, result } = results.quicksort;
    const lesson = { ...result.structuredContent.lesson, ...DUCKS };
    await bridge.sendToolInput({ arguments: { ...args, lesson } });
    await bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, lesson, media: mediaFor('landscape') } });
    await opened(frame);
    const before = await fitted(tab, frame, seen);
    assertBeside(await opening(frame), 'a photo still loading');
    fail();
    await until(() => frame.locator('#cell-goal .photo').isHidden(), Boolean, 'the photo to hide itself');
    const after = await fitted(tab, frame, seen);
    assertAcross(await opening(frame), 'a photo that did not load');
    assert.ok(after.asked < before.asked && after.asked === plain.asked, `the card is as tall as one with no photo: ${before.asked}px, then ${after.asked}px (no photo: ${plain.asked}px)`);
    assert.deepEqual(seen.errors, ['Failed to load resource: net::ERR_FAILED'], 'only the browser\'s note that the photo failed');
  } finally {
    await gone.tab.close();
  }
});

test('beside the photo every step is listed by name, open from the start, and a press on one opens it', { timeout: 60000 }, async () => {
  const host = await openHost(CAPS, { ...FULL, ...claude('dark') }, { width: OWNER.width });
  const { tab, frame, seen } = host;
  try {
    await paintChat(tab, 'dark');
    const lesson = await teach(host);
    await fitted(tab, frame, seen);
    const card = frame.locator('#cell-goal');
    assert.equal(await card.locator('details').count(), 0, 'nothing to open to see them');
    const boxes = await opening(frame);
    assertBeside(boxes, 'the steps');
    assert.deepEqual(await card.locator('.plan .btn-row').evaluateAll((all) => all.map((row) => [row.querySelector('.n').textContent, row.querySelector('.t').textContent])), lesson.blocks.map((b, i) => [String(i + 1), b.title]));
    // One under the other, 4px under the line over them, each 36px to press or more.
    assert.ok(Math.abs(boxes.steps[0].y - bottom(boxes.stepsLine) - 4) <= 0.5 && boxes.steps.every((row, i) => row.height >= 36 && row.x === boxes.steps[0].x && (!i || Math.abs(row.y - bottom(boxes.steps[i - 1])) <= 0.5)), JSON.stringify(boxes));
    await card.locator('.plan .btn-row').nth(2).click();
    assert.equal(await now(frame).getAttribute('id'), `step-${lesson.blocks[2].id}`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test("safety notes stand under the steps, beside a wide photo or a tall one, with everything to press in view at the owner's size, and the longest goal takes a line more", { timeout: 60000 }, async () => {
  // The balisong lesson has six steps and three safety notes. The first goal is three lines of the card; the second is as
  // long as a goal may be.
  const goal = DUCKS.goal;
  const longest = 'Explain why a newly hatched duckling follows its mother wherever she goes, and predict who or what it will follow when its first hours go differently to usual.';
  for (const shape of ['landscape', 'portrait']) {
    const host = await openHost(CAPS, { ...FULL, ...claude('dark') }, { width: OWNER.width });
    const { tab, frame, seen } = host;
    try {
      await tab.setViewportSize(OWNER);
      await paintChat(tab, 'dark');
      const lesson = await teach(host, { example: 'balisong-y2k', photo: shape, lesson: { goal } });
      const { asked } = await fitted(tab, frame, seen);
      const boxes = await opening(frame);
      const notes = await frame.locator('#safety').boundingBox();
      // Each line of the notes' words, as its box in the window.
      const lines = await frame.locator('#safety').evaluate((e) => {
        const boxes = [];
        const words = document.createRange();
        for (const texts = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); texts.nextNode(); ) {
          words.selectNodeContents(texts.currentNode);
          boxes.push(...[...words.getClientRects()].map((r) => ({ x: r.x, y: r.y, width: r.width, height: r.height })));
        }
        return boxes;
      });
      assert.equal(await frame.locator('#goal-title').textContent(), goal);
      assertBeside(boxes, shape);
      assert.ok(Math.abs(notes.y - bottom(boxes.steps.at(-1)) - 16) <= 0.5 && Math.min(...lines.map((l) => l.x)) === boxes.goal.x, `${shape}: the notes are under the steps, on the card's text edge: ${JSON.stringify({ notes, boxes })}`);
      const beside = lines.filter((l) => l.y < bottom(boxes.caption));
      assert.ok((shape === 'landscape' || beside.length > 0) && beside.every((l) => right(l) <= boxes.photo.x - 8), `${shape}: what is beside the photo is clear of it: ${JSON.stringify({ lines, photo: boxes.photo })}`);
      assert.ok(boxes.photo.y >= 0 && bottom(boxes.photo) <= OWNER.height && bottom(notes) <= boxes.showMe.y, `${shape}: ${JSON.stringify({ notes, boxes })}`);
      assertInView(boxes, OWNER, lesson.blocks.length, shape);
      await show(host, { example: 'balisong-y2k', photo: shape, lesson: { goal: longest } });
      assert.equal(await frame.locator('#goal-title').textContent(), longest);
      assert.equal((await fitted(tab, frame, seen)).asked, asked + 28, `${shape}: the longest goal takes one line more`);
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

// The scenes whose text falls short, each line naming its scene, and how many texts each scene had.
async function unclear(options, chats, parts = PARTS) {
  const low = [];
  const counts = [];
  await everyStep(options, async (name, { frame }) => {
    const found = await lowContrast(frame, parts, chats);
    counts.push(`${name} ${found.texts}`);
    low.push(...found.low.map((text) => `${name}: ${text}`));
  });
  return { low, counts };
}
// What a scene looks at: the open card, or Contents or Settings in its place, and what the page puts around it on its own
// background.
const PARTS = '#head, #ol-box, #room, .step[data-state="now"] .cell, #step-map, #settings, #next';
// The scenes on the sheet that SHOTS saves, in three columns.
const SHEET = [
  ['answer options and How sure', 'a wrong answer', 'a hint', 'a right answer'],
  ['a comparison table', 'a flashcard, turned', 'the recap', 'Contents'],
  ['a note, with the Next line', 'code, with a line opened', 'how-to steps with the 3D model', 'the algorithm run'],
];

for (const theme of ['dark', 'light']) {
  test(`every kind of step reads clearly on a card with no fill, in Claude's ${theme} look`, { timeout: 120000 }, async (t) => {
    const low = [];
    const counts = [];
    const shots = [];
    await everyStep({ theme }, async (name, { tab, frame }) => {
      if (name === 'Contents') {
        // Contents opens in the card's place, which waits out of sight until it closes: what the student reads is the list.
        const list = await frame.evaluate(() => ({ contents: document.getElementById('step-map').checkVisibility(), card: document.getElementById('cards').checkVisibility(), rows: document.querySelectorAll('#map-list .map-row').length }));
        assert.deepEqual([list.contents, list.card], [true, false], 'Contents, in place of the card');
        assert.ok((await lowContrast(frame, '#step-map', ['#808080'])).texts >= 2 * list.rows, "the names and what each step is for are measured");
      }
      const found = await lowContrast(frame, PARTS, CHATS[theme]);
      counts.push(`${name} ${found.texts}`);
      low.push(...found.low.map((text) => `${name}: ${text}`));
      if (SHOTS && SHEET.flat().includes(name)) shots.push({ name, png: await snap(tab, frame) });
    });
    t.diagnostic(`texts measured: ${counts.join('; ')}`);
    for (const line of low) t.diagnostic(line);
    assert.deepEqual(low, []);
    assert.ok(counts.length >= 30, 'every scene was looked at');
    if (SHOTS) await saveSheet(theme === 'dark' ? 'look-steps' : 'look-steps-light', SHEET.map((column) => column.map((name) => shots.find((shot) => shot.name === name))), OWNER.width);
  });
}

test("on a card with no fill, the Next line and a table have none either, but for the column that stays put in a table wider than the card, and a line's card has a rule in the margin", { timeout: 60000 }, async () => {
  const NONE = 'rgba(0, 0, 0, 0)';
  const SURFACE = 'rgb(48, 48, 46)'; // Claude's dark primary background, which fills what stands out from the chat
  const css = (frame, selector, ...props) =>
    frame.evaluate(([sel, names]) => names.map((name) => getComputedStyle(document.querySelector(sel))[name]), [`.step[data-state="now"] ${selector}`, props]);
  const sort = await openHost(CAPS, { ...FULL, ...claude('dark') }, { width: OWNER.width });
  try {
    await paintChat(sort.tab, 'dark');
    await teach(sort, { lesson: {} });
    await press(sort.frame);
    assert.deepEqual(await sort.frame.evaluate(() => [getComputedStyle(document.getElementById('next')).backgroundColor, document.getElementById('next').offsetParent !== null]), [NONE, true], 'the Next line');
    await goTo(sort.frame, 'vs');
    for (const part of ['.table-scroll', 'table', 'td', 'thead th']) assert.deepEqual(await css(sort.frame, part, 'backgroundColor'), [NONE], `the table: ${part}`);
    assert.deepEqual(await css(sort.frame, 'tbody th', 'backgroundColor', 'position'), [NONE, 'static'], 'the first column of a table that fits the card: nothing passes under it');
    assert.deepEqual(sort.seen.errors, []);
  } finally {
    await sort.tab.close();
  }
  // The same table with two more things in it, on a phone, is wider than the card: it scrolls, and the first column stays
  // put, on a ground of its own.
  const wide = await openHost(CAPS, { ...FULL, ...claude('dark') }, { width: 390 });
  try {
    await paintChat(wide.tab, 'dark');
    const blocks = results.quicksort.result.structuredContent.lesson.blocks.map((b) => (b.id === 'vs' ? { ...b, columns: [...b.columns, 'Heapsort', 'Insertion sort'], rows: b.rows.map((r) => ({ ...r, cells: [...r.cells, ...r.cells] })) } : b));
    await teach(wide, { lesson: { blocks } });
    await press(wide.frame);
    await goTo(wide.frame, 'vs');
    for (const part of ['.table-scroll', 'table', 'td + td', 'thead th']) assert.deepEqual(await css(wide.frame, part, 'backgroundColor'), [NONE], `the wide table: ${part}`);
    const scrolled = await now(wide.frame).locator('.table-scroll').evaluate((box) => {
      const lefts = () => ['tbody th', 'tbody td'].map((sel) => box.querySelector(sel).getBoundingClientRect().left);
      const [was, wasCell] = lefts();
      box.scrollLeft = 120;
      const [is, isCell] = lefts();
      return { held: is - was, moved: isCell - wasCell };
    });
    assert.deepEqual(scrolled, { held: 0, moved: -120 }, 'the first column stays put as the rest scrolls under it');
    for (const part of ['tbody th', 'thead td']) assert.deepEqual(await css(wide.frame, part, 'backgroundColor', 'position'), [SURFACE, 'sticky'], `the wide table's first column: ${part}`);
    assert.deepEqual(wide.seen.errors, []);
  } finally {
    await wide.tab.close();
  }
  const python = await openHost(CAPS, { ...FULL, ...claude('dark') }, { width: OWNER.width });
  try {
    await paintChat(python.tab, 'dark');
    await python.tab.route(/cdn\.jsdelivr\.net/, () => {});
    await teach(python, { example: 'python-basics', photo: null, lesson: {} });
    await press(python.frame);
    await goTo(python.frame, 'predict-list');
    await now(python.frame).locator('.code-gutter .ln.noted').first().click();
    assert.deepEqual(await css(python.frame, '.line-card', 'borderLeftWidth', 'borderLeftStyle', 'borderLeftColor', 'borderTopWidth', 'borderRightWidth', 'backgroundColor'), ['3px', 'solid', 'rgb(194, 192, 182)', '0px', '0px', NONE], "a line's card");
    // The rule stands in the margin: the words keep the card's text edge.
    const lefts = await now(python.frame).evaluate((step) => [step.querySelector('.line-card .lc-h'), step.querySelector('h2')].map((e) => e.getBoundingClientRect().left));
    assert.equal(lefts[0], lefts[1], "a line's card keeps the card's text edge");
    assert.deepEqual(python.seen.errors, []);
  } finally {
    await python.tab.close();
  }
});

test("on a phone in the chat, on a card with no fill, the steps' 3D model stands on a band of its own, as wide as the rows it is between", { timeout: 60000 }, async () => {
  // It goes with the step in play, in the list, whatever cap the chat gives, and nothing scrolls under it.
  for (const cap of [600, null]) {
    const host = await openHost(CAPS, { ...FULL, ...claude('dark'), platform: 'mobile', deviceCapabilities: { touch: true, hover: false }, ...(cap ? { containerDimensions: { maxHeight: cap } } : {}) }, { width: 390, touch: true });
    const { tab, frame, seen } = host;
    try {
      await paintChat(tab, 'dark');
      await teach(host, { example: 'balisong-y2k', photo: null, lesson: {} });
      await press(frame);
      await goTo(frame, 'how');
      const panel = await now(frame).locator('.steps-rig').evaluate((rig) => {
        const [band, stage] = [rig, rig.querySelector('.rig-stage')].map((e) => getComputedStyle(e));
        const card = rig.closest('.cell');
        const inside = card.getBoundingClientRect().width - 2 * (parseFloat(getComputedStyle(card).paddingLeft) + parseFloat(getComputedStyle(card).borderLeftWidth));
        return { stays: band.position, grounds: [band.backgroundColor, stage.backgroundColor], card: getComputedStyle(card).backgroundColor, wider: rig.getBoundingClientRect().width - inside, inList: Boolean(rig.closest('.step-list')) };
      });
      const FILL = 'rgb(38, 38, 36)'; // Claude's dark secondary background
      assert.deepEqual(panel, { stays: 'static', grounds: [FILL, FILL], card: 'rgba(0, 0, 0, 0)', wider: 24, inList: true }, cap ? `under a ${cap}px cap` : 'with no cap');
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

// Look F, the one the owner picked: the main button in the product's green, cards with no fill and a clearer border,
// Ask in the secondary text colour. From a host that sends light-dark() values, as Claude does, and from one that
// sends the plain value for its mode.
const LOOK_F = {
  dark: { button: 'rgb(74, 222, 128)', label: 'rgb(5, 46, 22)', border: 'rgba(222, 220, 209, 0.3)', ask: 'rgb(194, 192, 182)' },
  light: { button: 'rgb(21, 128, 61)', label: 'rgb(255, 255, 255)', border: 'rgba(31, 30, 29, 0.3)', ask: 'rgb(61, 61, 58)' },
};
test("in the chat the main button is the product's green, a card has no fill and a clearer border, and Ask is quiet, each reading at 4.5:1 or better", { timeout: 60000 }, async () => {
  for (const theme of ['dark', 'light']) {
    for (const plain of [false, true]) {
      const host = await openHost(CAPS, { ...FULL, ...claude(theme, { plain }) }, { width: OWNER.width });
      const { tab, frame, seen } = host;
      try {
        await paintChat(tab, theme);
        await teach(host);
        const what = `${theme}${plain ? ', plain values' : ''}`;
        assert.equal(await frame.evaluate(() => document.documentElement.dataset.style), 'claude', what);
        assert.ok(await hostColours(frame), `${what}: the host's colours are on the page`);
        const look = await frame.evaluate(() => {
          const css = (selector) => getComputedStyle(document.querySelector(selector));
          const [button, card, ask] = ['#cell-goal .btn-go', '#cell-goal', '#ask-btn'].map(css);
          return { button: button.backgroundColor, label: button.color, card: card.backgroundColor, border: card.borderTopColor, ask: ask.color, askFill: ask.backgroundColor, page: getComputedStyle(document.body).backgroundColor };
        });
        assert.deepEqual(look, { ...LOOK_F[theme], card: 'rgba(0, 0, 0, 0)', askFill: 'rgba(0, 0, 0, 0)', page: 'rgba(0, 0, 0, 0)' }, what);
        for (const part of ['#cell-goal .btn-go', '#ask-btn', '#cell-goal']) {
          const found = await lowContrast(frame, part, CHATS[theme]);
          assert.ok(found.texts > 0 && found.low.length === 0, `${what}: ${part} reads at 4.5:1 or better: ${found.low.join('; ')}`);
        }
        assert.deepEqual(seen.errors, []);
      } finally {
        await tab.close();
      }
    }
  }
});

test("a host that sends no style variables gets the same look from the values Claude documents, and steps that read clearly", { timeout: 120000 }, async (t) => {
  for (const theme of ['dark', 'light']) {
    let card = null;
    const { low, counts } = await unclear({ theme, context: { theme }, examples: ['quicksort'] }, CHATS[theme]);
    const host = await openHost(CAPS, { ...FULL, theme }, { width: OWNER.width });
    try {
      await teach(host);
      card = await host.frame.evaluate(() => {
        const css = (selector) => getComputedStyle(document.querySelector(selector));
        const [button, card, ask] = ['#cell-goal .btn-go', '#cell-goal', '#ask-btn'].map(css);
        return { button: button.backgroundColor, label: button.color, card: card.backgroundColor, border: card.borderTopColor, ask: ask.color, page: getComputedStyle(document.body).backgroundColor };
      });
      assert.equal(await hostColours(host.frame), false, `${theme}: the host gave no colours`);
    } finally {
      await host.tab.close();
    }
    assert.deepEqual(card, { ...LOOK_F[theme], card: 'rgba(0, 0, 0, 0)', page: 'rgba(0, 0, 0, 0)' }, theme);
    for (const line of low) t.diagnostic(`${theme}: ${line}`);
    assert.deepEqual(low, [], theme);
    assert.ok(counts.length >= 12, 'every scene was looked at');
  }
});

// The student picks a mode the chat is not in: the page paints its own, in its own colours. A host that sends plain
// values gives the colours of the chat's mode, which must not reach the page then: they made white buttons on white.
test('a mode the chat is not in is drawn in the page\'s own colours, whatever the host sends', { timeout: 180000 }, async (t) => {
  for (const [theme, mode] of [['dark', 'Light'], ['light', 'Dark']]) {
    for (const plain of [true, false]) {
      const what = `${mode} in a ${theme} chat${plain ? ', plain values' : ''}`;
      const painted = [];
      const low = [];
      await everyStep({ theme, context: claude(theme, { plain }), choose: [mode], examples: ['quicksort'] }, async (name, { frame }) => {
        painted.push({ colours: await hostColours(frame), ...(await frame.evaluate(() => ({ theme: document.documentElement.dataset.theme, page: getComputedStyle(document.body).backgroundColor }))) });
        low.push(...(await lowContrast(frame, `${PARTS}, #bar`, CHATS[theme])).low.map((text) => `${name}: ${text}`));
      });
      const PAGE = { Light: 'rgb(255, 255, 255)', Dark: 'rgb(48, 48, 46)' }; // Claude's primary background in that mode
      assert.ok(painted.length >= 12 && painted.every((p) => p.theme === mode.toLowerCase() && !p.colours && p.page === PAGE[mode]), `${what}: ${JSON.stringify(painted[0])}`);
      for (const line of low) t.diagnostic(`${what}: ${line}`);
      assert.deepEqual(low, [], what);
    }
  }
});

test("the second button at the foot starts on the card's text edge", { timeout: 60000 }, async () => {
  const host = await openHost(CAPS, { ...FULL, ...claude('dark') }, { width: OWNER.width });
  const { tab, frame, seen } = host;
  try {
    await paintChat(tab, 'dark');
    await teach(host, { lesson: {} });
    const lined = async (name, text) => {
      const second = now(frame).locator('.acts .sec .btn');
      assert.equal(await second.textContent(), name);
      const [button, words] = [await second.boundingBox(), await now(frame).locator(text).boundingBox()];
      assert.ok(Math.abs(button.x - words.x) <= 0.5, `${name}: the button starts at ${button.x}px, the card's text at ${words.x}px`);
    };
    await lined('Test me first', '#goal-title');
    await press(frame);
    await goTo(frame, 'check');
    await lined('Skip', '.q');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});
