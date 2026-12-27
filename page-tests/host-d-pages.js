// npm run test:host (with the other page-tests/host*.js files)
//
// The opening page, the recap, and the card that stands in for a lesson (docs/design/system.md, section 4): what each
// shows and says, where its parts stand, and that it reads on every ground a chat may have, in each place Claude shows
// the page. SHOTS=<a folder of your own> saves them all (d-pages-*.png).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { useHost, client, load, results, openHost, until, now, at, primary, press, checkAs, back, opened, steady, setWidth, goTo, blockOf, recapOf, SHOTS, snap, saveSheet, claude, CHATS, paintChat, PHOTOS, picture, mediaFor, show, fitted, lowContrast } from './harness.js';

useHost(['quicksort', 'balisong-y2k', 'python-basics']);

const CAPS = { updateModelContext: { text: {} }, message: { text: {} } };
// As long as a goal may be.
const LONGEST = 'Explain why a newly hatched duckling follows its mother wherever she goes, and predict who or what it will follow when its first hours go differently to usual.';

// Where Claude shows the page: a phone's chat, the side panel as it opens, a chat 717px wide, and full screen.
// The panel and full screen have a height of their own. In a chat the page is as tall as it asks to be, and the window
// shows this much of it.
const PLACES = {
  phone: { width: 390, height: 844, touch: true },
  panel: { width: 620, height: 700, full: true },
  chat: { width: 717, height: 700 },
  full: { width: 1280, height: 800, full: true },
};
async function inPlace(place, theme, see, { context = {}, page, width = PLACES[place].width, height = PLACES[place].height } = {}) {
  const { full = false, touch = false } = PLACES[place];
  const host = await openHost(
    CAPS,
    { displayMode: full ? 'fullscreen' : 'inline', availableDisplayModes: ['inline', 'fullscreen'], ...claude(theme), ...(touch ? { platform: 'mobile', deviceCapabilities: { touch: true, hover: false } } : {}), ...context },
    { width, touch, page },
  );
  const { tab, seen } = host;
  tab.setDefaultTimeout(10000);
  try {
    // The window is wider than the frame, so a bar to scroll it by takes none of the frame's room.
    await tab.setViewportSize({ width: width + 40, height });
    if (full) host.setContext({}); // as tall as the window
    await paintChat(tab, theme);
    await tab.route(/cdn\.jsdelivr\.net/, () => {}); // Python is left loading: no code is run here
    await see({ ...host, place, theme, width, height, touch });
    assert.deepEqual(seen.errors, [], `${place}, ${theme}`);
  } finally {
    await tab.close();
  }
}
const close = (a, b, what) => assert.ok(Math.abs(a - b) <= 0.5, `${what}: ${a}px, not ${b}px`);

// In the page: the parts of the open card, or of the one in a lesson's place, each as its box in pixels from the card's
// top left corner (null for one that does not show), and where the card is in the frame.
const measure = (frame) =>
  frame.evaluate(() => {
    const card = [...document.querySelectorAll('#cards .cell')].find((e) => e.checkVisibility());
    const c = card.getBoundingClientRect();
    const box = (e) => {
      const r = e?.checkVisibility() ? e.getBoundingClientRect() : null;
      return r && { left: r.left - c.left, right: r.right - c.left, top: r.top - c.top, bottom: r.bottom - c.top, width: r.width, height: r.height };
    };
    const one = (part) => box(card.querySelector(part));
    const all = (part) => [...card.querySelectorAll(part)].map(box).filter(Boolean);
    return {
      card: { left: c.left, top: c.top + scrollY, width: c.width, height: c.height },
      goal: one('h2:not(#msg-title), .goal'),
      photo: one('.photo img, .photo > .shot'),
      words: one('.photo figcaption'),
      line: one('.plan-h, .plan-more > summary'),
      rows: all('.plan > li'),
      numbers: all('.plan .n'),
      names: all('.plan .n + span'),
      safety: one('#safety'),
      foot: one(':scope > .acts'),
      second: one(':scope > .acts .sec .btn'),
      main: one(':scope > .acts > .btn-go'),
    };
  });

// In the page: what of the open card is off the rules every part keeps. A part to press smaller than this (a link in a
// line of text left out), words of a size the page has not, and words that reach out of the card.
const offRules = (frame, least) =>
  frame.evaluate((least) => {
    const card = [...document.querySelectorAll('#cards .cell')].find((e) => e.checkVisibility());
    const c = card.getBoundingClientRect();
    const shows = (e) => e.checkVisibility({ visibilityProperty: true });
    const say = (e) => `"${(e.textContent || e.getAttribute('aria-label') || e.id).trim().slice(0, 30)}"`;
    const small = [...card.querySelectorAll('button, summary, textarea, input, select')]
      .filter(shows)
      .map((e) => [e, e.getBoundingClientRect()])
      .filter(([, r]) => r.width < least - 0.5 || r.height < least - 0.5)
      .map(([e, r]) => `${say(e)} is ${Math.round(r.width)} by ${Math.round(r.height)}px`);
    const off = [];
    const texts = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const [text, of] = [texts.currentNode, texts.currentNode.parentElement];
      if (!text.data.trim() || !shows(of) || of.closest('.sr-only, svg')) continue;
      if (![22, 17, 14, 15, 16].includes(parseFloat(getComputedStyle(of).fontSize))) off.push(`${say(of)} is ${getComputedStyle(of).fontSize}`);
      const words = document.createRange();
      words.selectNodeContents(text);
      const r = words.getBoundingClientRect();
      if (r.left < c.left || r.right > c.right || r.top < c.top || r.bottom > c.bottom) off.push(`${say(of)} reaches out of the card`);
    }
    return [...small, ...off];
  }, least);
// The rules above, and words that read on every ground the chat may have.
async function looks({ frame, theme, touch }, what) {
  await steady(frame);
  const read = await lowContrast(frame, '#cards .cell', CHATS[theme]);
  assert.ok(read.texts > 0, `${what}: there is text`);
  assert.deepEqual([...read.low, ...(await offRules(frame, touch ? 44 : 36))], [], what);
}
// A picture of the frame, for a sheet, when SHOTS names a folder.
const shots = {};
const take = async (sheet, column, name, { tab, frame }) => {
  if (!SHOTS) return;
  ((shots[sheet] ??= [])[column] ??= []).push({ name, png: await snap(tab, frame) });
};
const save = async (sheet, width) => SHOTS && saveSheet(sheet, shots[sheet], width);

// ---- The opening page -------------------------------------------------------------------------------------------------

test('in a chat 717px wide and in the side panel at 620, each 700px tall, the goal, the photo, every step by name and both buttons are in view, for lessons of five and six steps, with a wide photo and a tall one, dark and light', { timeout: 240000 }, async () => {
  for (const place of ['chat', 'panel']) {
    for (const theme of ['dark', 'light']) {
      await inPlace(place, theme, async (host) => {
        const { tab, frame, height } = host;
        for (const shape of ['landscape', 'portrait']) {
          for (const [example, goal] of [['quicksort'], ['quicksort', LONGEST], ['balisong-y2k']]) {
            const what = `${place}, ${theme}, ${example}${goal ? ' with the longest goal' : ''}, ${shape}`;
            const lesson = await show(host, { example, photo: shape, lesson: goal ? { goal } : {} });
            await looks(host, what);
            const { card, goal: heading, photo, rows, second, main } = await measure(frame);
            assert.equal(rows.length, lesson.blocks.length, what);
            for (const [part, box] of Object.entries({ heading, photo, second, main, ...rows })) assert.ok(box && card.top + box.top >= 0 && card.top + box.bottom <= height, `${what}: ${part} is in view: ${JSON.stringify(box)} in a card ${card.top}px down`);
            // The names show whole, and so does the photo, in its own shape.
            const names = await now(frame).locator('.plan .btn-row').evaluateAll((all) =>
              all.map((row) => {
                const words = document.createRange();
                words.selectNodeContents(row.querySelector('.t'));
                const [w, r] = [words, row].map((e) => e.getBoundingClientRect());
                return { name: row.querySelector('.t').textContent, whole: w.left >= r.left && w.right <= r.right && w.top >= r.top && w.bottom <= r.bottom };
              }),
            );
            assert.deepEqual(names, lesson.blocks.map((b) => ({ name: b.title, whole: true })), what);
            const [w, h] = PHOTOS[shape];
            assert.ok(Math.abs(photo.width / photo.height - w / h) < 0.02, `${what}: the photo keeps its shape: ${JSON.stringify(photo)}`);
          }
        }
        // As a press sees it: Start, where it is in the window, opens step 1.
        assert.equal(await tab.evaluate(() => scrollY), 0);
        const start = await primary(frame).boundingBox();
        await tab.mouse.click(start.x + start.width / 2, start.y + start.height / 2);
        assert.equal(await at(frame), `step-${blockOf('balisong-y2k', 'note').id}`);
      });
    }
  }
});

test('the parts of the opening page stand where the design has them, at every width, with a wide photo, one of 4:3, a tall one and none', { timeout: 240000 }, async () => {
  // Each place, and a phone as wide as the photo has the steps under it.
  for (const [place, width] of [...Object.entries(PLACES).map(([name, at]) => [name, at.width]), ['phone', 599]]) {
    // With room for all of it, so the buttons are at the end of the page, not of the window.
    await inPlace(
      place,
      'dark',
      async (host) => {
        const { frame, touch } = host;
        for (const shape of ['landscape', '4:3', 'portrait', null]) {
          const what = `${place}, ${width}px, ${shape ?? 'no photo'}`;
          await show(host, { example: 'balisong-y2k', photo: shape });
          await steady(frame);
          const { card, goal, photo, words, line, rows, numbers, names, safety, foot, second, main } = await measure(frame);
          const edge = touch ? 17 : 25; // the card's line and its padding
          const text = card.width - 2 * edge;
          close(goal.left, edge, `${what}: the goal is on the text edge`);
          // Under the goal: beside the steps, in a column of 248px (296 in the widest frames), or what the names leave of it; on a phone, over them, as
          // wide as they are. A tall one is held to 240px in height, and has the width that goes with it.
          const column = touch ? text : Math.min(width >= 1050 ? 296 : 248, text - 240 - 24);
          if (shape) {
            const [w, h] = PHOTOS[shape];
            close(photo.top, goal.bottom + 16, `${what}: the photo under the goal`);
            close(photo.left, edge + text - column, `${what}: the photo at its column's start`);
            close(photo.width, w < h ? (240 * w) / h : column, `${what}: the photo's width`);
            close(photo.height, (photo.width * h) / w, `${what}: its height goes with that, so it is whole`);
            close(words.top, photo.bottom + 8, `${what}: its words under it`);
            close(words.right, edge + text, `${what}: they have the column`);
          } else assert.equal(photo ?? words, null, what);
          close(line.top, (touch && shape ? words.bottom : goal.bottom) + 16, `${what}: how many steps`);
          // Each row reaches 12px into the margins: 36px to press, 44 on touch, or more where a name takes two lines.
          const right = touch || !shape ? edge + text : edge + text - column - 24;
          rows.forEach((row, i) => {
            close(row.top, i ? rows[i - 1].bottom : line.bottom + 4, `${what}: row ${i + 1}`);
            assert.ok(row.height >= (touch ? 44 : 36), `${what}: row ${i + 1} is ${row.height}px tall`);
            close(numbers[i].left, edge, `${what}: its number is on the text edge`);
            close(names[i].left, edge + 24 + 8, `${what}: its name after a column of 24px`);
            assert.ok(names[i].right <= right + 0.5, `${what}: its name ends ${names[i].right}px in, past ${right}px`);
          });
          close(safety.top, rows.at(-1).bottom + 16, `${what}: how to stay safe, under the steps`);
          close(foot.top, Math.max(safety.bottom, touch || !shape ? 0 : words.bottom) + 16, `${what}: the foot under it all`);
          close(second.left, edge, `${what}: Test me first`);
          close(main.right, edge + text, `${what}: Start`);
          close(card.height - main.bottom, edge, `${what}: the card ends under Start`);
          assert.deepEqual(await now(frame).locator('.acts button').filter({ visible: true }).allInnerTexts(), ['Test me first', 'Start'], what);
        }
        if (place !== 'panel') return;
        // Come back to once it has started, it is as it was: the names have 240px or more, and the photo its column.
        await show(host, { photo: 'landscape' });
        await press(frame);
        await back(frame);
        await looks(host, 'come back to');
        const { card, photo, rows } = await measure(frame);
        const text = card.width - 50;
        close(photo.width, Math.min(248, text - 240 - 24), 'the photo beside the names');
        assert.ok(rows.every((row) => row.right <= photo.left), `the steps are beside it: ${JSON.stringify([rows, photo])}`);
      },
      { width, height: 1000 },
    );
  }
});

test('from 3 steps to 20 each shows by name: in one column to six, and past six in two columns under the photo, with its words beside it', { timeout: 120000 }, async () => {
  const NAMES = ['What it is', 'Partition around a pivot', 'Watch each pivot land in its place', 'A random pivot avoids the slow case on a list that is in order'];
  for (const place of ['phone', 'chat']) {
    await inPlace(place, 'light', async (host) => {
      const { frame, bridge, touch } = host;
      const note = blockOf('quicksort', 'note');
      const stepsOf = (count) => Array.from({ length: count }, (_, i) => ({ ...note, id: `s${i + 1}`, title: NAMES[i % NAMES.length], summary: undefined }));
      // Where each row is, from the first.
      const layout = (rows) => rows.map(({ left, top }) => [left, top].map((side, i) => Math.round(side - rows[0][['left', 'top'][i]])));
      // While it is on its way, once all of it is written. A step on its own is not listed.
      const { args } = results.quicksort;
      const onItsWay = async (count) => {
        await bridge.sendToolInput({ arguments: { ...args, lesson: { ...args.lesson, blocks: stepsOf(count) } } });
        await until(() => frame.locator('#wait-size').textContent(), (line) => line.startsWith(`${count} step`), `${count} on the way`);
        return measure(frame);
      };
      assert.equal((await onItsWay(1)).rows.length, 0);
      const coming = await onItsWay(12);
      for (const count of [12, 3, 6, 7, 20]) {
        const what = `${count} steps, ${place}`;
        const blocks = stepsOf(count);
        await show(host, { photo: 'landscape', lesson: { blocks } });
        await looks(host, what);
        const { card, photo, words, line, rows, numbers, names } = await measure(frame);
        if (count === 12) assert.deepEqual(layout(rows), layout(coming.rows), `${what}: as while they were on their way`);
        const edge = touch ? 17 : 25;
        const text = card.width - 2 * edge;
        const two = !touch && count > 6;
        assert.match(await now(frame).locator('.plan-h').textContent(), new RegExp(`^${count} steps · about \\d+ min · intermediate$`));
        assert.deepEqual(await now(frame).locator('.plan .btn-row').evaluateAll((all) => all.map((row) => [row.querySelector('.n').textContent, row.querySelector('.t').textContent])), blocks.map((b, i) => [`${i + 1}`, b.title]), what);
        // Down the first column, then down the second, 24px away, which starts level with it.
        const lefts = two ? [edge, edge + (text + 24) / 2] : [edge];
        const columns = lefts.map((left) => rows.map((_, i) => i).filter((i) => Math.abs(numbers[i].left - left) <= 1));
        assert.deepEqual(columns.flat(), rows.map((_, i) => i), `${what}: ${JSON.stringify(numbers.map((n) => n.left))}`);
        for (const column of columns) {
          assert.ok(column.length > 0, `${what}: a column with nothing in it`);
          assert.ok(Math.abs(rows[column[0]].top - rows[0].top) <= 1, `${what}: the columns start level`);
          close(names[column[0]].top, names[0].top, `${what}: their first names too`);
          for (const [k, i] of column.entries()) {
            assert.ok(!k || Math.abs(rows[i].top - rows[column[k - 1]].bottom) <= 1, `${what}: row ${i + 1} under row ${i}`);
            close(names[i].left, numbers[i].left + 32, `${what}: name ${i + 1}`);
          }
        }
        if (two) {
          close(photo.left, edge, `${what}: the photo on the text edge`);
          close(photo.width, 248, `${what}: the photo`);
          close(words.left, edge + 248 + 24, `${what}: its words beside it`);
          close(words.top, photo.top, `${what}: level with its top`);
          close(line.top, Math.max(photo.bottom, words.bottom) + 16, `${what}: the steps under the photo`);
        }
      }
    });
  }
});

test('where the chat caps the view the steps fold to their count, and where that is not enough (on a phone, or beside a tall photo) the photo goes under the buttons: the goal and both buttons stay in view, and a press lists the steps', { timeout: 120000 }, async () => {
  for (const [place, shape, low] of [['phone', 'landscape', true], ['chat', 'landscape', false], ['chat', 'portrait', true]]) {
    const where = `${place}, ${shape}`;
    const cap = 600;
    await inPlace(
      place,
      'light',
      async (host) => {
        const { tab, frame, seen, setContext } = host;
        const lesson = await show(host, { example: 'balisong-y2k', photo: shape });
        await fitted(tab, frame, seen, cap);
        const count = now(frame).locator('.plan-more > summary');
        assert.equal(await count.textContent(), '6 steps · about 20 min · beginner', where);
        const folded = await measure(frame);
        assert.equal(folded.rows.length, 0, `${where}: the list is folded`);
        for (const part of ['goal', 'line', 'second', 'main']) assert.ok(folded.card.top + folded[part].bottom <= cap, `${where}: ${part} is in view: ${JSON.stringify(folded)}`);
        if (low) {
          assert.ok(folded.photo.top > folded.foot.bottom, `${where}: the photo is under the buttons: ${JSON.stringify(folded)}`);
          if (place === 'phone') close(folded.words.top, folded.photo.bottom + 8, `${where}: with its words under it`);
          else assert.ok(folded.words.top === folded.photo.top && folded.words.left > folded.photo.right, `${where}: with its words beside it: ${JSON.stringify(folded)}`);
        } else close(folded.photo.top, folded.line.top, `${where}: the photo stays beside the line`);
        await looks(host, `${where}, folded`);
        await count.press('Enter');
        await steady(frame);
        assert.equal((await measure(frame)).rows.length, lesson.blocks.length, `${where}: every step, once it is opened`);
        assert.ok(await count.evaluate((e) => e === document.activeElement), 'and the keyboard stays there');
        // With the cap gone everything is in its place.
        setContext({ containerDimensions: { maxHeight: 3000 } });
        await until(() => count.count(), (n) => n === 0, `${where}: the list with no fold`);
        await steady(frame);
        const open = await measure(frame);
        assert.equal(open.rows.length, lesson.blocks.length, where);
        assert.ok(open.photo.top < open.foot.top, `${where}: the photo over the buttons`);
      },
      { context: { containerDimensions: { maxHeight: cap } } },
    );
  }
});

test('the opening page is fitted to the room it has without the card that stood in its place: a lesson that comes after a screen that said there was none is laid out as one that came at once', { timeout: 60000 }, async () => {
  const cap = 600;
  await inPlace(
    'chat',
    'dark',
    async (host) => {
      const { tab, frame, bridge, seen } = host;
      const laidOut = async () => {
        await show(host, { photo: 'landscape' });
        await fitted(tab, frame, seen, cap);
        return measure(frame);
      };
      const first = await laidOut();
      assert.ok(first.rows.length === 5 && first.photo.top < first.foot.top, `every step beside the photo: ${JSON.stringify(first)}`);
      await bridge.sendToolResult({ isError: true, content: [{ type: 'text', text: 'It has no goal.' }] });
      await until(() => frame.locator('#msg-title').isVisible(), Boolean, 'the screen that says so');
      assert.deepEqual(await laidOut(), first);
    },
    { context: { containerDimensions: { maxHeight: cap } } },
  );
});

test('where the chat caps the view the opening page is fitted again when its card gets narrower or wider: each step by name where there is room for that, else their count', { timeout: 60000 }, async () => {
  const [wide, narrow] = [760, 620];
  const host = await openHost(CAPS, { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'], ...claude('light') }, { width: wide });
  const { tab, frame, seen, setContext } = host;
  try {
    await show(host, { photo: 'landscape', lesson: { goal: LONGEST } });
    // How many steps it lists by name in a frame this wide, and how far down Start ends.
    const page = async (width) => {
      await setWidth(tab, frame, width);
      const { card, main, rows } = await measure(frame);
      return { rows: rows.length, end: card.top + main.bottom };
    };
    const ends = { [wide]: (await page(wide)).end, [narrow]: (await page(narrow)).end };
    // A view with room for every step by name in the wider card only.
    const cap = Math.floor((ends[wide] + ends[narrow]) / 2);
    assert.ok(ends[wide] < cap && cap < ends[narrow], JSON.stringify(ends));
    setContext({ containerDimensions: { maxHeight: cap } });
    for (const width of [narrow, wide, narrow, wide]) {
      const { rows, end } = await page(width);
      const what = `${width}px wide, at a cap of ${cap}px: ${JSON.stringify({ rows, end })}`;
      assert.ok(end <= cap, `Start is in view, ${what}`);
      assert.equal(rows, width === wide ? 5 : 0, `the steps by name in the wider card, their count in the narrower one, ${what}`);
      assert.ok(!(await frame.locator('#room').isVisible()), `no word of more room, ${what}`);
    }
    // The steps' names come out over it and take nothing from it.
    await setWidth(tab, frame, 1060);
    const card = async () => (await measure(frame)).card;
    const open = await card();
    await frame.locator('#map-btn').click();
    await steady(frame);
    assert.deepEqual(await card(), open);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a photo that a low view leaves out of sight under the buttons has loaded before it is scrolled to', { timeout: 60000 }, async () => {
  const cap = 300;
  await inPlace(
    'chat',
    'dark',
    async (host) => {
      const { tab, frame, seen } = host;
      await show(host, { photo: 'landscape' }); // waits for the photo
      await fitted(tab, frame, seen, cap);
      const { foot, photo } = await measure(frame);
      assert.ok(photo.top > foot.bottom, `the photo is under the buttons: ${JSON.stringify({ foot, photo })}`);
      const [top, view] = await now(frame).locator('.photo img').evaluate((img) => [img.getBoundingClientRect().top, innerHeight]);
      assert.ok(view === cap && top >= view, `and all of it is out of view: ${top}px down a view of ${view}px`);
    },
    { context: { containerDimensions: { maxHeight: cap } } },
  );
});

test('a photo that came without its size, as when Commons did not answer the server, is whole and held to its height once it has loaded, and where the chat caps the view the opening page is fitted again then', { timeout: 120000 }, async () => {
  const { args, result } = results.quicksort;
  const media = { lesson: { ...mediaFor('portrait').lesson, width: null, height: null, author: null, license: null } };
  // How the opening page stands before the photo has loaded and after it, in a chat that caps the view (no cap: as tall as
  // it is).
  const each = async (place, containerDimensions) => {
    const pages = [];
    await inPlace(
      place,
      'light',
      async ({ tab, frame, bridge }) => {
        let letIn;
        const wait = new Promise((go) => (letIn = go));
        await tab.route(/upload\.wikimedia\.org/, async (route) => {
          await wait;
          await route.fulfill({ contentType: 'image/svg+xml', body: picture(...PHOTOS.portrait) });
        });
        await bridge.sendToolInput({ arguments: args });
        await bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, media } });
        await opened(frame);
        const page = async () => {
          await steady(frame);
          const { card, rows, photo, main } = await measure(frame);
          pages.push({ rows: rows.length, photo: [photo.width, photo.height].map(Math.round), end: card.top + main.bottom });
        };
        await page();
        letIn();
        await until(() => now(frame).locator('.photo img').evaluate((img) => img.naturalWidth), Boolean, 'the photo');
        await page();
      },
      { context: { containerDimensions } },
    );
    return pages;
  };
  for (const place of ['chat', 'phone']) {
    const [first, last] = await each(place, {});
    assert.deepEqual([first.photo[1], last.photo], [0, [180, 240]], `${place}: ${JSON.stringify([first, last])}`);
    const cap = Math.floor((first.end + last.end) / 2);
    for (const { end, photo } of await each(place, { maxHeight: cap })) assert.ok(end <= cap, `${place}: Start ends ${end}px down a view of ${cap}px, with a photo ${photo[1]}px tall`);
  }
});

test('where the chat caps the view the opening page is fitted again when the chat’s font comes in after the lesson, as in a chat opened again: Start stays in view, and a list the student opened stays open where it was', { timeout: 120000 }, async () => {
  // A font with wide letters, whose file comes once it is let in.
  const file = await readFile(createRequire(import.meta.url).resolve('@fontsource/patrick-hand/files/patrick-hand-latin-400-normal.woff2'));
  const { variables } = claude('dark').styles;
  const styles = { variables: { ...variables, '--font-sans': `Late, ${variables['--font-sans']}` }, css: { fonts: "@font-face { font-family: Late; size-adjust: 200%; src: url('https://cdn.jsdelivr.net/late.woff2'); }" } };
  // How the opening page stands before the font has come in and after it, in a chat that caps the view (no cap: as tall
  // as it is). act: what the student does before it comes.
  const each = async (place, containerDimensions, act = () => {}) => {
    const pages = [];
    await inPlace(place, 'dark', async (host) => {
      const { tab, frame, setContext } = host;
      let letIn;
      const wait = new Promise((go) => (letIn = go));
      await tab.route(/late\.woff2$/, async (route) => {
        await wait;
        await route.fulfill({ contentType: 'font/woff2', body: file, headers: { 'access-control-allow-origin': '*' } });
      });
      setContext({ styles, containerDimensions });
      await show(host, { example: 'balisong-y2k', photo: 'landscape' });
      const page = async () => {
        await steady(frame);
        const { card, rows, photo, foot, main } = await measure(frame);
        pages.push({ rows: rows.length, up: photo.top < foot.top, end: card.top + main.bottom });
      };
      await page();
      const after = await act(host);
      letIn();
      await until(() => frame.evaluate(() => [...document.fonts].find((face) => face.family === 'Late').status), (status) => status === 'loaded', 'the font');
      await page();
      await after?.(page);
    });
    return pages;
  };
  for (const place of ['chat', 'phone']) {
    const [first, last] = await each(place, {});
    // Room for all of it until the font has come in, and then for no more than the count of the steps.
    const cap = Math.floor((first.end + last.end) / 2);
    const [all, fewer] = await each(place, { maxHeight: cap });
    assert.deepEqual([all.rows, fewer.rows], [6, 0], `${place}: ${JSON.stringify([all, fewer])}`);
    for (const { end } of [all, fewer]) assert.ok(end <= cap, `${place}: Start ends ${end}px down a view of ${cap}px`);

    // Not room for all of it: the student opens the list.
    const lower = Math.ceil(first.end) - 1;
    const [folded, open, closed] = await each(place, { maxHeight: lower }, async ({ frame }) => {
      const count = now(frame).locator('.plan-more > summary');
      await count.press('Enter');
      return async (page) => {
        assert.ok(await count.evaluate((e) => e === document.activeElement), `${place}: the keyboard stays on it`);
        await count.press('Enter');
        await page();
      };
    });
    assert.deepEqual([folded, open, closed].map(({ rows, up }) => ({ rows, up })), [0, 6, 0].map((rows) => ({ rows, up: true })), place);
    assert.ok(closed.end <= lower, `${place}, with the list closed again: Start ends ${closed.end}px down a view of ${lower}px`);
  }
});

// ---- The recap ----------------------------------------------------------------------------------------------------------

// Through a skill's lesson: eight tries of ten that worked, then a right answer, a wrong one and one skipped; to the recap.
async function throughSkill({ frame }) {
  const card = now(frame);
  const [how, quiz] = ['steps', 'quiz'].map((type) => blockOf('balisong-y2k', type));
  await press(frame);
  await goTo(frame, how.id);
  await card.locator('.step-list .btn-row').nth(how.items.length - 1).click();
  await press(frame); // Try it
  await card.locator('.try-it input').fill('8');
  await press(frame);
  await goTo(frame, quiz.id);
  await card.locator('.opt').nth(quiz.questions[0].answer).click();
  await checkAs(frame, 'Sure');
  await press(frame); // Next question
  await card.getByRole('button', { name: /^Move ".*" down$/ }).first().click(); // still not the right order
  await checkAs(frame, 'Think so');
  // The first order comes from the lesson's words. With more out of place a hint comes before the answer.
  const hint = card.getByRole('button', { name: 'Need a hint?' });
  if (await hint.count()) await hint.click();
  await card.getByRole('button', { name: 'Show answer' }).click();
  await press(frame); // Next question
  await card.getByRole('button', { name: 'Skip', exact: true }).click();
  await goTo(frame, 'recap');
}

// In the page: how far down the recap each of its parts starts, and every number in it with its size.
const recapParts = (frame) =>
  now(frame).evaluate((step) => {
    const PARTS = { Recap: 'h2', 'Explain it in your own words': '#explain-title', 'the goal, asked back': '#explain-goal', 'the box to answer in': '#explain-text', 'Send to Claude': '.inline-acts > .btn', 'how it went': '.tally', 'what to go over': '.look-again', 'the folds': '.folds', 'the foot': '.cell > .acts' };
    const top = (e) => (e?.checkVisibility() ? e.getBoundingClientRect().top : null);
    const numbers = [];
    const texts = document.createTreeWalker(step.querySelector('.cell'), NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) if (/\d/.test(texts.currentNode.data) && texts.currentNode.parentElement.checkVisibility()) numbers.push([texts.currentNode.data.trim(), parseFloat(getComputedStyle(texts.currentNode.parentElement).fontSize)]);
    return { tops: Object.entries(PARTS).map(([name, part]) => [name, top(step.querySelector(part))]), numbers, heading: parseFloat(getComputedStyle(step.querySelector('h2')).fontSize) };
  });

for (const place of Object.keys(PLACES)) {
  for (const theme of ['dark', 'light']) {
    test(`the opening page and the recap (${place}, ${PLACES[place].width}px, Claude's ${theme} look): the way in with a photo and with safety notes; then explaining it first, how it went, what to go over, and the one thing most worth doing next`, { timeout: 120000 }, async () => {
      const sheet = `d-pages-${place}-${theme}`;
      await inPlace(place, theme, async (host) => {
        const { frame } = host;
        await show(host, { photo: 'landscape' });
        await looks(host, 'the opening page');
        await take(sheet, 0, 'The opening page', host);
        await show(host, { example: 'balisong-y2k', photo: 'portrait' });
        await looks(host, 'the opening page of a skill');
        await take(sheet, 1, 'A skill, with a tall photo', host);

        await throughSkill(host);
        await looks(host, 'the recap');
        const { tops, numbers, heading } = await recapParts(frame);
        assert.ok(tops.every(([, top], i) => top !== null && (!i || top > tops[i - 1][1])), `explaining it comes first: ${JSON.stringify(tops)}`);
        assert.equal(await now(frame).locator('details .explain-back').count(), 0, 'and is not folded away');
        assert.ok(numbers.length > 5 && numbers.every(([, size]) => size < heading), `no number is as large as the ${heading}px heading: ${JSON.stringify(numbers)}`);
        assert.equal(await now(frame).locator('#explain-goal').textContent(), 'Your goal. Land the Y2K rollover, a butterfly-knife trick, on a trainer 8 times out of 10, with your fingers clear of the handles. How would you teach it to a friend?');
        assert.deepEqual(await recapOf(frame), {
          tally: '1 correct 1 not quite 1 skipped 8/10 worked, target 8',
          lists: { 'Go over these': ['6. Fingers, order and parts | Questions 2 and 3 | Not quite'] },
          main: 'Review the 2',
        });
        await take(sheet, 2, 'The recap', host);
      });
      await save(sheet, PLACES[place].width);
    });
  }
}

test('Send to Claude posts the goal and the answer once, by its button or by Ctrl+Enter, and opens the key points then; with nothing written it asks for a few sentences', { timeout: 60000 }, async () => {
  await inPlace('chat', 'light', async (host) => {
    const { frame, seen } = host;
    const { topic, goal } = await show(host);
    await press(frame);
    await goTo(frame, 'recap');
    const card = now(frame);
    const [box, send] = [card.locator('#explain-text'), card.getByRole('button', { name: 'Send to Claude' })];
    const line = card.locator('.inline-acts > .small-note');
    const points = () => card.locator('.key-points').evaluate((e) => e.open);
    assert.equal(await line.textContent(), 'Claude checks it against the sources and answers in the chat.');
    const [button, note] = [await send.boundingBox(), await line.boundingBox()];
    assert.ok(note.x > button.x + button.width && note.y < button.y + button.height && note.y + note.height > button.y, 'where it goes stands beside the button');

    await send.click();
    assert.equal(await line.textContent(), 'Write a few sentences first.');
    assert.ok(await box.evaluate((e) => e === document.activeElement), 'and the keyboard is in the box');
    assert.deepEqual([seen.messages, await points()], [[], false]);

    const posts = (text) => `My goal in this lesson on ${topic} was “${goal}”\n\nHere is my answer, in my own words.\n\n${text}\n\nPlease check it against the sources. Say what I got right and what is missing or wrong, then ask me one question that makes me think. Don't rewrite it for me.`;
    await box.fill('Each pivot is the largest item left.');
    await send.click();
    await until(() => line.textContent(), (t) => t === 'Check the chat. Send it there if Claude asks.', 'what became of it, in the line’s place');
    assert.deepEqual([seen.messages, await points()], [[posts('Each pivot is the largest item left.')], true]);
    assert.deepEqual(await send.boundingBox(), button, 'and nothing moved');

    await box.fill('So a split takes off one item.');
    await box.press('Control+Enter');
    await until(() => seen.messages, (sent) => sent.length === 2, 'the second message');
    assert.equal(seen.messages[1], posts('So a split takes off one item.'));
    assert.equal(await at(frame), 'step-recap', 'and Enter pressed nothing else');
  });
});

test('the foot of the recap has one main button, for what is most worth doing next: a step not opened yet, the review, a question left, then coming back tomorrow, with more practice beside it; and what to go over says what the student did there, with a press for another go', { timeout: 60000 }, async () => {
  await inPlace('chat', 'dark', async (host) => {
    const { frame, seen } = host;
    const [note, quiz, practice] = ['note', 'quiz', 'practice'].map((type) => blockOf('quicksort', type));
    const { topic } = await show(host, { lesson: { blocks: [note, quiz, practice] } });
    const card = now(frame);
    // To the recap by its number beside the card, for its tally, its button and its rows.
    const recap = async (tally, main, rows = []) => {
      await frame.locator('#chips .chip').last().click();
      const { lists, ...shown } = await recapOf(frame);
      assert.deepEqual({ ...shown, rows: lists['Go over these'] ?? [] }, { tally, main, rows });
      assert.deepEqual(await card.locator('.acts button').filter({ visible: true }).allInnerTexts(), main === 'Come back tomorrow' ? ['Practise more', main] : [main]);
    };
    const go = async () => {
      await press(frame);
      return at(frame);
    };
    const [q] = quiz.questions;
    const [wrong, missed] = [q, q.again].map(({ options, answer }) => options[answer === 0 ? 1 : 0]);
    const pick = (words) => card.locator('.opt').filter({ has: frame.getByText(words, { exact: true }) }).click();
    const row = `2. ${quiz.title} | You said “${wrong}”.`;

    await press(frame);
    await recap('3 not tried', 'Go to step 2');
    assert.equal(await go(), 'step-check');
    await pick(wrong);
    await checkAs(frame, 'Sure');
    await recap('1 not quite 2 not tried', 'Review the 1', [`${row} | Not quite`]);
    assert.equal(await go(), 'step-check-0-review');
    await pick(missed);
    await press(frame); // Check
    await recap('1 not quite 2 not tried', 'Go to step 3', [`${row} Missed in the review. | Not quite`]);
    await card.locator('.look-again .btn-row').first().click();
    assert.equal(await at(frame), 'step-check-0-review', 'another go');
    await pick(q.again.options[q.again.answer]);
    await press(frame); // Check
    await recap('1 answered right in the review 2 not tried', 'Go to step 3');
    assert.equal(await go(), 'step-practice');
    await card.locator('.answer').fill('15');
    await press(frame); // Check
    await recap('1 correct 1 answered right in the review 1 not tried', 'Answer the 1 you left');
    assert.equal(await go(), 'step-practice');
    await press(frame); // Next problem
    await card.locator('.answer').fill('none');
    await press(frame); // Check
    await recap('2 correct 1 answered right in the review', 'Come back tomorrow');
    assert.equal(await card.locator('.look-again').isVisible(), false, 'and there is nothing to go over');
    await card.getByRole('button', { name: 'Practise more', exact: true }).click();
    assert.equal(await at(frame), 'step-recap');
    await until(() => seen.messages, (sent) => sent.length === 1, 'the request for more practice');
    assert.equal(seen.messages[0], `Please give me more practice on ${topic} (use the practice tool). Aim at what I missed the first time. That was step 2, “${quiz.title}”, where I answered “${wrong}”. Here are my results. 0 of 1 question right first time. 2 of 2 practice problems right first time. 1 of 1 right in the review.`);
  });
});

test('the recap tells results apart by a sign and a word, not by colour alone: right, not quite, not sure, skipped, answered right in the review and not tried', { timeout: 60000 }, async () => {
  await inPlace('chat', 'light', async (host) => {
    const { frame } = host;
    const card = now(frame);
    const blocks = ['quiz', 'practice'].map((type) => blockOf('python-basics', type));
    const [quiz] = blocks;
    // One of the problems shows a drawing, which is no step here.
    const drawing = { ...blockOf('python-basics', 'diagram'), step: false };
    await show(host, { example: 'python-basics', lesson: { blocks: [...blocks, drawing] } });
    await press(frame);
    const answer = (q, right) => card.locator('.opt').nth(right ? q.answer : q.answer === 0 ? 1 : 0).click();
    const [first, second, third] = quiz.questions;
    await answer(first, true);
    await checkAs(frame, 'Sure');
    await press(frame); // Next question
    await answer(second, false);
    await checkAs(frame, 'Sure');
    await card.getByRole('button', { name: 'Show answer' }).click();
    await press(frame); // Next question
    await answer(third, true);
    await checkAs(frame, 'Not sure');
    await card.locator('.explain').fill('It sorts the list in place.');
    await press(frame); // Explain
    await press(frame); // Next question
    await card.getByRole('button', { name: 'Skip', exact: true }).click();
    const toRecap = async () => {
      await goTo(frame, 'recap'); // past the review cards, which stay to come
      return recapOf(frame);
    };
    const { title } = quiz;
    assert.deepEqual(await toRecap(), {
      tally: '1 correct 1 not quite 1 not sure 1 skipped 4 not tried',
      lists: { 'Go over these': [`1. ${title} | Questions 2, 3 and 4 | Not quite`], 'Not done yet': [`2. ${blocks[1].title}`] },
      main: 'Review the 3',
    });
    // Each count's sign, as it is drawn: its strokes, or the empty ring.
    const signs = () => card.locator('.tally .got').evaluateAll((all) => Object.fromEntries(all.map((got) => [got.textContent.replace(/[\d\s]+/g, ' ').trim(), [...got.querySelectorAll('path')].map((p) => p.getAttribute('d')).join() || 'a ring'])));
    const before = await signs();
    assert.equal(before['not sure'], before.skipped, 'one mark for not sure and skipped, as on their steps: the words tell them apart');
    assert.equal(new Set(Object.values(before)).size, 4, JSON.stringify(before));

    // The second, right in the review; the third, missed there; the fourth, still to come. A question comes back as a
    // new case, where it has one.
    const again = ({ again: q, ...own }, right) => {
      const { options, answer } = q ?? own;
      return card.locator('.opt').filter({ has: frame.getByText(options[right ? answer : answer === 0 ? 1 : 0], { exact: true }) }).click();
    };
    await press(frame);
    await again(second, true);
    await press(frame); // Check
    await press(frame); // Continue
    await again(third, false);
    await press(frame); // Check
    assert.equal((await toRecap()).tally, '1 correct 1 not quite 1 skipped 1 answered right in the review 4 not tried');
    const after = await signs();
    assert.equal(new Set(Object.values(after)).size, 5, JSON.stringify(after));
  });
});

test('what became of a message comes into view as it is sent, with the way back to the chat, though the button that sent it is at the very end of the view: on a phone in full screen, under Claude’s bars too, and in the chat; and a student who has scrolled on by the time it is answered stays there', { timeout: 120000 }, async () => {
  const bars = { top: 100, right: 0, bottom: 110, left: 0 };
  for (const [where, height, full, insets] of [['full screen', 667, true], ['full screen, under the bars', 780, true, bars], ['the chat', 600, false]]) {
    await inPlace(
      'phone',
      'light',
      async (host) => {
        const { tab, frame, bridge, seen, setContext } = host;
        const [note, quiz] = ['note', 'quiz'].map((type) => blockOf('quicksort', type));
        await show(host, { lesson: { blocks: [note, quiz] } });
        await press(frame);
        await goTo(frame, 'check');
        await now(frame).locator('.opt').nth(quiz.questions[0].answer).click();
        await checkAs(frame, 'Sure');
        await goTo(frame, 'recap');
        if (full) setContext({ displayMode: 'fullscreen', ...(insets ? { safeAreaInsets: insets } : {}) });
        // The chat answers once it is let to.
        let answer;
        bridge.onmessage = undefined; // so the SDK doesn't warn that it is replaced
        bridge.onmessage = (p) => new Promise((done) => {
          seen.messages.push(p.content[0].text);
          answer = () => done({});
        });
        // Where a part of the page is on the screen, and what of the screen nothing covers.
        const [from, to] = [insets?.top ?? 0, height - (insets?.bottom ?? 0)];
        const onScreen = async (part) => {
          const [inFrame, box] = [await frame.locator(part).evaluate((e) => e.getBoundingClientRect().toJSON()), await tab.locator('#f').boundingBox()];
          return { x: box.x + inFrame.x, top: box.y + inFrame.top, bottom: box.y + inFrame.bottom };
        };
        const inSight = async (part, when) => {
          await steady(frame);
          const { top, bottom } = await onScreen(part);
          assert.ok(top >= from - 0.5 && bottom <= to + 0.5, `${where}, ${when}: ${part} is ${top} to ${bottom}px down, and ${from} to ${to}px shows`);
        };
        const page = full ? frame : tab; // what the student scrolls
        const button = '#step-recap [data-primary]';
        const send = async (count) => {
          const { x, top } = await onScreen(button);
          await tab.touchscreen.tap(x + 20, top + 20);
          await until(() => seen.messages, (sent) => sent.length === count, 'the message');
        };

        await steady(frame);
        await page.evaluate((by) => scrollBy(0, by), (await onScreen(button)).bottom - to);
        await inSight(button, 'before it is pressed');
        await send(1);
        await until(() => onScreen('#tutor-note'), ({ bottom }) => bottom <= to + 0.5, 'the note to come into view');
        assert.equal(await frame.locator('#tutor-note').textContent(), 'Sending to the chat…');
        await inSight('#tutor-note', 'as it is sent');
        answer();
        await until(() => frame.locator('#tutor-note').textContent(), (text) => text === (full ? 'Claude answers in the chat. Send it there if Claude asks.' : 'Check the chat. Send it there if Claude asks.'), 'what became of it');
        await inSight('#tutor-note', 'once it is answered');
        assert.equal(await frame.locator('#tutor-back').isVisible(), full);
        if (full) await inSight('#tutor-back', 'once it is answered');

        await send(2);
        await page.evaluate(() => scrollTo(0, 0));
        answer();
        await until(() => frame.locator('#tutor-note').textContent(), (text) => text !== 'Sending to the chat…', 'what became of the second');
        await steady(frame);
        assert.equal(await page.evaluate(() => scrollY), 0, `${where}: the student stays where they went`);
      },
      { height },
    );
  }
});

test('on a phone the recap says what became of an explanation in the room of the line that was there, so nothing under it moves; and in full screen, where the chat is out of sight, gives the way back to it right under', { timeout: 60000 }, async () => {
  for (const full of [false, true]) {
    await inPlace('phone', 'dark', async (host) => {
      const { frame, seen, setContext } = host;
      await show(host, { lesson: { blocks: [blockOf('quicksort', 'note'), blockOf('quicksort', 'quiz')] } });
      await press(frame);
      await goTo(frame, 'recap');
      if (full) setContext({ displayMode: 'fullscreen' });
      await steady(frame);
      const said = now(frame).locator('.explain-back .small-note').last();
      // From the top of the line to what stands under it.
      const room = () => frame.evaluate(() => document.querySelector('#cell-recap .tally').getBoundingClientRect().top - document.querySelector('.inline-acts > .small-note').getBoundingClientRect().top);
      assert.equal(await said.textContent(), 'Claude checks it against the sources and answers in the chat.');
      const before = await room();
      await now(frame).locator('textarea').fill('Each split takes off one number.');
      await now(frame).getByRole('button', { name: 'Send to Claude' }).click();
      await until(() => said.textContent(), (t) => t === (full ? 'Claude answers in the chat. Send it there if Claude asks.' : 'Check the chat. Send it there if Claude asks.'), 'what became of it');
      const back = now(frame).locator('.inline-acts').getByRole('button', { name: 'Back to the chat' });
      assert.equal(await back.isVisible(), full);
      if (!full) return assert.equal(await room(), before, 'nothing under the line moves');
      const [line, way] = [await said.boundingBox(), await back.boundingBox()];
      assert.ok(way.y >= line.y + line.height && way.y - line.y - line.height <= 16, `right under the line: ${line.y + line.height} to ${way.y}`);
      await back.click();
      await until(() => seen.modes, (m) => m.at(-1) === 'inline', 'the request to go back to the chat');
      await until(() => frame.evaluate(() => document.documentElement.dataset.display), (d) => d === 'inline', 'the lesson back in the chat');
      assert.ok(await back.isHidden());
      assert.equal(await room(), before, 'and its room goes with it');
    });
  }
});

// ---- In a lesson's place ------------------------------------------------------------------------------------------------

// In the page: the head's title and its tools, where each is, and whether the tools can be seen or pressed.
const headOf = (frame) =>
  frame.evaluate(() => {
    const [title, bar] = ['title-h', 'bar'].map((id) => document.getElementById(id));
    const box = (e) => {
      const { left, top, width, height } = e.getBoundingClientRect();
      return [left, top + scrollY, width, height].map((v) => Math.round(v * 10) / 10);
    };
    return { title: title.checkVisibility() ? box(title) : null, tools: box(bar), inUse: bar.checkVisibility({ visibilityProperty: true }) && !bar.inert };
  });

// In the page: what the card in a lesson's place says and offers.
const wait = (frame) =>
  frame.evaluate(() => {
    const words = (e) => (e?.checkVisibility() ? e.textContent.trim() : null);
    const offers = [...document.querySelectorAll('#wait :is(.btn, summary)')].filter((e) => e.checkVisibility()).map((e) => e.innerText.trim());
    return { topic: words(document.getElementById('title')), heading: words(document.getElementById('msg-title')), says: words(document.getElementById('msg')), offers: offers.filter(Boolean) };
  });

for (const place of ['chat', 'phone']) {
  for (const theme of ['dark', 'light']) {
    test(`what stands in for a lesson, beside a normal step (${place}, Claude's ${theme} look): the opening page filling in as Claude writes it, or in its card what happened, in two short sentences and one thing to do; a recap with nothing to go over, and a message the chat did not take`, { timeout: 120000 }, async () => {
      const sheet = `d-pages-states-${place}-${theme}`;
      await inPlace(place, theme, async (host) => {
        const { frame, bridge, seen } = host;
        const { args, result } = results.quicksort;
        const { topic, level, goal } = args.lesson;
        // A name for each step that takes one line, as a bar does, however narrow the card.
        const blocks = args.lesson.blocks.map((b, k) => ({ ...b, title: ['Partition around a pivot', 'Watch each pivot land', 'Sorted input', 'A random pivot', 'Count the cost'][k] }));
        const { structuredContent } = result;
        // A photo with the height its bar has: a wide one beside the steps, a tall one over them.
        const shape = place === 'chat' ? 'landscape' : 'portrait';
        const { alt, caption } = mediaFor(shape).lesson;
        const image = { search: 'ducklings', alt, caption };
        const [stands, heads] = [{}, {}];
        const state = async (column, name, expected) => {
          await until(() => wait(frame), ({ heading, says }) => heading === expected.heading && says === expected.says, name);
          await looks(host, name);
          assert.deepEqual(await wait(frame), expected, name);
          assert.ok((expected.says.match(/[.!?](?=\s|$)/g) ?? []).length <= 2 && expected.offers.filter((text) => text !== 'Details').length <= 1, `${name}: two sentences and one thing to do, at most`);
          stands[name] = (await measure(frame)).card;
          heads[name] = await headOf(frame);
          assert.equal(heads[name].inUse, false, `${name}: no tools for a lesson that is not there`);
          await take(sheet, column, name, host);
        };

        // While Claude writes, bars stand where the goal, the photo and the steps will be. A bar shows on every ground.
        const names = () => frame.locator('#wait-plan > li').evaluateAll((all) => all.map((li) => li.querySelector('.n + span')?.textContent ?? ''));
        await state(0, 'Writing, with nothing yet', { topic: null, heading: null, says: 'Writing your lesson', offers: [] });
        assert.deepEqual(await names(), ['', '', '', '', '']);
        assert.equal(await frame.getByRole('list', { name: 'The steps' }).count(), 0, 'no bars are read out');
        const blank = await measure(frame);
        const bars = await frame.evaluate((chats) => {
          const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
          // How light these colours are, one over the other, as WCAG counts it.
          const light = (...colours) => {
            for (const colour of colours) {
              pen.fillStyle = colour;
              pen.fillRect(0, 0, 1, 1);
            }
            const [r, g, b] = [...pen.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
            return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
          };
          return ['#wait-goal', '.shot', '#wait-caption', '#wait .credit', '#wait-size', '#wait-plan > li'].flatMap((part) => {
            const bar = getComputedStyle(document.querySelector(part), '::before').backgroundColor;
            return chats.map((chat) => {
              const [a, b] = [light(chat), light(chat, bar)];
              return { part, chat, contrast: Math.max(a, b) / Math.min(a, b) };
            });
          });
        }, CHATS[theme]);
        assert.ok(bars.length >= 18 && bars.every((bar) => bar.contrast > 1.2), JSON.stringify(bars));
        await bridge.sendToolInputPartial({ arguments: { research: args.research, lesson: { topic, level, goal, image, blocks: [...blocks.slice(0, 2), { type: 'quiz' }] } } });
        await until(names, (list) => list[1] === blocks[1].title, 'the first steps by name');
        await state(0, 'Writing, with two steps', { topic, heading: null, says: 'Writing your lesson', offers: [] });
        assert.deepEqual([await frame.locator('#wait-goal').textContent(), await names()], [goal, [blocks[0].title, blocks[1].title, '', '', '']]);
        assert.equal(await frame.getByRole('list', { name: 'The steps' }).count(), 1, 'the names are read out');
        const partly = await measure(frame);
        await bridge.sendToolInput({ arguments: { ...args, lesson: { ...args.lesson, image, blocks } } });
        await state(1, 'Written, before its photo', { topic, heading: null, says: 'Getting photos and sources', offers: [] });
        const written = await measure(frame);

        // What became of it. The head keeps the topic of the one on its way.
        await bridge.sendToolCancelled({ reason: 'user action' });
        await state(2, 'Stopped', { topic, heading: 'The lesson was stopped', says: 'Claude can make it again when you’re ready.', offers: ['Details', 'Ask Claude to make it again'] });
        await bridge.sendToolResult({ isError: true, content: [{ type: 'text', text: 'The lesson was refused. blocks[1] needs a title.' }] });
        await state(2, 'Not ready', { topic, heading: 'The lesson isn’t ready', says: 'Claude was told what went wrong and usually tries again. If it doesn’t, ask it to.', offers: ['Details'] });
        await bridge.sendToolResult({ content: [{ type: 'text', text: 'The lesson is ready.' }] });
        await state(2, 'Nothing came', { topic, heading: 'No lesson to show', says: 'The lesson didn’t reach this page. Claude can make it again.', offers: ['Ask Claude to make it again'] });
        await bridge.sendToolResult({ ...result, structuredContent: { ...structuredContent, lesson: { topic, goal, blocks: [{ type: 'hologram', id: 'a' }] } } });
        await state(2, 'Can’t be shown', { topic, heading: 'This lesson can’t be shown', says: 'Claude can make it again. If you see this again, start a new chat.', offers: ['Details', 'Ask Claude to make it again'] });
        await frame.locator('#msg-more > summary').click();
        assert.match(await frame.locator('#msg-detail').innerText(), /^blocks\[0\]\.type: /);
        await looks(host, 'Can’t be shown, with its details');
        await frame.locator('#retry').click();
        await until(() => frame.locator('#tutor-note').textContent(), (text) => text === 'Check the chat. Send it there if Claude asks.', 'what became of the request');
        assert.equal(seen.messages.length, 1);
        assert.match(seen.messages[0], /^Can you make the lesson again\? The page couldn’t show it\.\n\n\S/);

        // The lesson: nothing that was written has moved, and its card is where each of these was.
        await show(host, { photo: shape, lesson: { blocks } });
        await steady(frame);
        const open = await measure(frame);
        await take(sheet, 1, 'The opening page', host);
        const [none, some, all, parts] = [blank, partly, written, open].map(({ goal, photo, words, line, rows }) => ({ goal, photo, words, line, ...rows }));
        assert.equal(Object.keys(parts).length, 9, 'five steps');
        for (const [when, was] of [['with two steps', some], ['before its photo', all]]) {
          for (const part of Object.keys(parts)) for (const side of ['top', 'height']) close(was[part]?.[side], parts[part][side], `${when}, the ${side} of ${part}`);
          for (const side of ['left', 'width']) close(was.goal[side], parts.goal[side], `${when}, the ${side} of the goal`);
        }
        // With nothing written yet, a bar was where each part is under a goal of two lines, as this one is in the chat.
        if (place === 'chat') close(none.goal.height, parts.goal.height, 'the two bars for the goal');
        for (const part of Object.keys(parts).filter((name) => name !== 'goal')) {
          close(none[part]?.top - none.goal.bottom, parts[part].top - parts.goal.bottom, `the bar for ${part}, under the goal`);
          close(none[part].height, parts[part].height, `the height of the bar for ${part}`);
        }
        for (const [name, card] of Object.entries(stands)) for (const side of ['left', 'top', 'width']) close(card[side], open.card[side], `${name}: the card’s ${side}`);
        // Nor has the head: its tools had their room from the start, and the topic stands where it was written.
        const head = await headOf(frame);
        assert.ok(head.inUse && head.title, JSON.stringify(head));
        for (const [name, { title, tools }] of Object.entries(heads)) assert.deepEqual({ title: title ?? head.title, tools }, { title: head.title, tools: head.tools }, `${name}: the head`);

        // A normal step; then the recap of a lesson with everything right.
        const [note, quiz] = ['note', 'quiz'].map((type) => blockOf('quicksort', type));
        await show(host, { lesson: { blocks: [note, quiz] } });
        await press(frame);
        await steady(frame);
        await take(sheet, 0, 'A normal step', host);
        await goTo(frame, 'check');
        await now(frame).locator('.opt').nth(quiz.questions[0].answer).click();
        await checkAs(frame, 'Sure');
        await goTo(frame, 'recap');
        assert.deepEqual(await recapOf(frame), { tally: '1 correct', lists: {}, main: 'Practise more' });
        assert.equal(await now(frame).locator('.look-again').isVisible(), false);
        await looks(host, 'nothing to go over');
        await take(sheet, 3, 'Nothing to go over', host);

        // A message the chat did not take: a line in place of the one beside the button, the message to copy, and Copy.
        bridge.onmessage = undefined; // so the SDK doesn't warn that it is replaced
        bridge.onmessage = async () => ({ isError: true });
        const box = now(frame).locator('#explain-text');
        const line = now(frame).locator('.inline-acts > .small-note');
        await box.fill('Each pivot is the largest item left.');
        await now(frame).getByRole('button', { name: 'Send to Claude' }).click();
        await until(() => line.textContent(), (text) => text === 'If it didn’t reach the chat, you can copy it from here.', 'what became of the message');
        await looks(host, 'a message the chat did not take');
        await take(sheet, 3, 'A message the chat did not take', host);
        const message = await frame.locator('#copy-text').inputValue();
        assert.match(message, /^My goal in this lesson on [^]*Each pivot is the largest item left\./);
        await now(frame).getByRole('button', { name: 'Copy', exact: true }).click();
        await until(() => line.textContent(), (text) => text === 'Copied. Paste it into the chat.', 'what to do next');
        await box.fill('');
        await box.press('Control+V');
        assert.equal(await box.inputValue(), message, 'it is on the clipboard');
      });
      await save(sheet, PLACES[place].width);
    });
  }
}

// What a host sends of arguments that are written this far: what is open in them is closed, and a name that has no value yet
// is left out.
function healed(text) {
  const open = [];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\\') i++;
    else if (text[i] === '"') quoted = !quoted;
    else if (!quoted && /[{[]/.test(text[i])) open.unshift(text[i] === '{' ? '}' : ']');
    else if (!quoted && /[}\]]/.test(text[i])) open.shift();
  }
  const closed = quoted ? `${text}"` : text;
  for (let end = closed.length; ; end--) {
    try {
      return JSON.parse(closed.slice(0, end) + open.join(''));
    } catch {
      // What is at the end cannot stand on its own: a character less.
    }
  }
}

test('while Claude writes a lesson, its topic, its goal, the photo’s caption and each step’s name show as soon as they are written, whole, though the step is not; and more than five steps, and a photo there will not be, change the page as soon as that is known', { timeout: 120000 }, async () => {
  await inPlace('chat', 'light', async ({ frame, bridge }) => {
    const { args, result } = results.quicksort;
    const { topic, level, goal, blocks: given } = args.lesson;
    const shown = () =>
      frame.evaluate(() => {
        const said = (e) => (e.checkVisibility() ? e.textContent : null);
        const [head, title, goal, caption, photo] = ['title-h', 'title', 'wait-goal', 'wait-caption', 'wait-photo'].map((id) => document.getElementById(id));
        return { topic: head.hidden ? '' : title.textContent, goal: said(goal), photo: photo.checkVisibility(), caption: said(caption), names: [...document.querySelectorAll('#wait-plan > li')].map((li) => li.querySelector('.n + span')?.textContent ?? '') };
      });
    // As they come: written this far, the host sends this. The first step is a question, which cannot be read before its
    // answers are there.
    const quiz = given.findIndex((b) => b.type === 'quiz');
    const blocks = [given[quiz], ...given.filter((_, k) => k !== quiz)].map(({ type, id, title, ...rest }) => ({ type, id, title, ...rest }));
    const { alt, caption } = mediaFor('landscape').lesson;
    const text = JSON.stringify({ research: args.research, lesson: { topic, level, goal, image: { search: 'ducklings', alt, caption }, blocks } });
    const ends = (key, value) => text.indexOf(`"${key}":${JSON.stringify(value)}`) + `"${key}":${JSON.stringify(value)}`.length;
    const parts = { topic: ends('topic', topic), goal: ends('goal', goal), caption: ends('caption', caption), ...blocks.map((b) => ends('title', b.title)) };
    const whole = { topic, goal, caption, ...blocks.map((b) => b.title) };
    for (let far = 40; far < text.length; far += 40) {
      await bridge.sendToolInputPartial({ arguments: healed(text.slice(0, far)) });
      await steady(frame);
      const now = await shown();
      const { names, ...rest } = now;
      for (const [part, at] of Object.entries(parts)) {
        const says = { ...rest, ...names }[part];
        assert.ok(says === whole[part] || !says, `${part} is there whole or not at all: "${says}", ${far} characters in`);
        if (far >= at + 60) assert.equal(says, whole[part], `${part}, written ${far - at} characters ago`);
        if (far <= at) assert.equal(says, '', `${part}, not written yet`);
      }
      assert.ok(now.photo && names.length === 5, `${far} characters in: ${JSON.stringify(now)}`);
    }

    // Past five steps the list grows by one as each is begun, and past six it is laid out in two columns, under the photo.
    const { image } = JSON.parse(text).lesson;
    const begun = async (count, photo) => {
      const steps = Array.from({ length: count }, (_, k) => ({ type: 'note', id: `s${k + 1}`, title: `Step ${k + 1}` }));
      await bridge.sendToolInputPartial({ arguments: { research: args.research, lesson: { topic, level, goal, ...photo, blocks: [...steps, { type: 'note' }] } } });
      await until(shown, ({ names }) => names[count - 1] === `Step ${count}`, `${count} steps`);
      const { photo: box, words, line, rows } = await measure(frame);
      return { rows: rows.length, columns: new Set(rows.map((row) => Math.round(row.left))).size, beside: Boolean(box) && box.top === line.top, words: words && (words.top > box.top ? 'under it' : 'beside it') };
    };
    assert.deepEqual(await begun(4, { image }), { rows: 5, columns: 1, beside: true, words: 'under it' });
    assert.deepEqual(await begun(5, { image }), { rows: 6, columns: 1, beside: true, words: 'under it' });
    assert.deepEqual(await begun(6, { image }), { rows: 7, columns: 2, beside: false, words: 'beside it' });
    // A photo without a caption, and none, once the steps after it have begun.
    assert.deepEqual(await begun(2, { image: { search: 'ducklings', alt } }), { rows: 5, columns: 1, beside: true, words: 'under it' });
    assert.equal((await shown()).caption, null, 'no line for a caption');
    assert.deepEqual(await begun(2, {}), { rows: 5, columns: 1, beside: false, words: null });

    // All of it, without a goal and with a step that has no name: the card says what the opening page will in their place.
    const lesson = structuredClone(args.lesson);
    delete lesson.goal;
    delete lesson.blocks[0].title;
    await bridge.sendToolInput({ arguments: { ...args, lesson } });
    const { goal: said, names } = await until(shown, ({ names }) => names[1] === given[1].title, 'all of it');
    await bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, lesson } });
    await opened(frame);
    assert.deepEqual([said, names], [await now(frame).locator('h2').textContent(), await now(frame).locator('.plan .t').allTextContents()]);
    assert.ok(said && names.every(Boolean), JSON.stringify([said, names]));
  });
});

test('in the reader’s own colours, where a bar would not show, what is not written yet is outlined in their grey, and the main button does not look like one that works', { timeout: 60000 }, async () => {
  // The harder way round: Claude in one mode, the reader's colours in the other.
  for (const [theme, reader] of [['light', 'dark'], ['dark', 'light']]) {
    await inPlace('chat', theme, async ({ tab, frame }) => {
      await tab.emulateMedia({ forcedColors: 'active', colorScheme: reader });
      await until(() => wait(frame), ({ says }) => says === 'Writing your lesson', 'the page to say what is on its way');
      const outlines = await frame.evaluate(() => {
        const probe = document.body.appendChild(document.createElement('i'));
        const theirs = (name) => {
          probe.style.color = name;
          return getComputedStyle(probe).color;
        };
        const [grey, highlight] = ['GrayText', 'Highlight'].map(theirs);
        probe.remove();
        const places = [['#wait-goal', '::before'], ['#wait-goal', '::after'], ['.shot', '::before'], ['#wait-caption', '::before'], ['#wait .credit', '::before'], ['#wait .credit', '::after'], ['#wait-size', '::before'], ...[1, 2, 3, 4, 5].map((k) => [`#wait-plan > li:nth-child(${k})`, '::before']), ['#wait-acts > .btn-go']];
        return places.map(([part, bar]) => {
          const style = getComputedStyle(document.querySelector(part), bar);
          return { part, edge: `${style.borderTopWidth} ${style.borderTopStyle}`, grey: style.borderTopColor === grey, works: style.backgroundColor === highlight };
        });
      });
      for (const { part, ...look } of outlines) assert.deepEqual(look, { edge: '1px solid', grey: true, works: false }, `${part}, on a ${reader} ground`);
    });
  }
});

// ---- The practice page ----------------------------------------------------------------------------------------------------

test('the practice page speaks of its problems, never of a goal or a lesson: while they are written, on its opening page, in Settings, in its recap and when there are none', { timeout: 60000 }, async () => {
  // The practice tool's own page, with two problems from research a lesson was built from.
  const { tools } = await client.listTools();
  const { contents } = await client.readResource({ uri: tools.find((t) => t.name === 'practice')._meta.ui.resourceUri });
  const { problems, sources } = (await load('quicksort')).lesson.blocks.find((b) => b.type === 'practice');
  const args = { research: results.quicksort.args.research, problems, sources };
  const result = await client.callTool({ name: 'practice', arguments: args });
  for (const [place, theme] of [['chat', 'dark'], ['phone', 'light']]) {
    await inPlace(
      place,
      theme,
      async (host) => {
        const { frame, bridge, seen } = host;
        const card = now(frame);
        // Every word that shows, and the names and tooltips of what there is to press.
        const speaks = async (what) => {
          const words = await frame.evaluate(() => [document.getElementById('nb').innerText, ...[...document.querySelectorAll('#nb :is(button, summary, textarea, input)')].filter((e) => e.checkVisibility()).flatMap((e) => [e.ariaLabel, e.title, e.placeholder])].filter(Boolean).join('\n'));
          assert.doesNotMatch(words, /\b(goals?|lessons?)\b/i, what);
        };
        const inWords = async (what) => {
          await looks(host, what);
          await speaks(what);
        };
        await until(() => wait(frame), ({ says }) => says === 'Writing your practice problems', 'the page to say what is on its way');
        assert.equal(await frame.locator('#wait-photo').isVisible(), false, 'no photo is on its way');
        await inWords('while they are written');
        // Its title takes the bar's place as soon as it is written, whole.
        const title = () => frame.evaluate(() => [document.getElementById('title-h').hidden ? '' : document.getElementById('title').textContent, document.getElementById('wait-goal').textContent]);
        await bridge.sendToolInputPartial({ arguments: { research: args.research, title: 'Sorted li' } });
        await steady(frame);
        assert.deepEqual(await title(), ['', ''], 'its title is half written');
        await bridge.sendToolInputPartial({ arguments: { research: args.research, title: 'Sorted lists', problems: [{ kind: 'number' }] } });
        await until(title, ([head]) => head !== '', 'its title');
        assert.deepEqual(await title(), ['Sorted lists', 'Sorted lists']);
        await bridge.sendToolInput({ arguments: { ...args, title: 'Sorted lists' } });
        assert.deepEqual(await until(() => wait(frame), ({ says }) => says === 'Getting your problems ready', 'all of them'), { topic: 'Sorted lists', heading: null, says: 'Getting your problems ready', offers: [] });
        await bridge.sendToolResult(result);
        await opened(frame);

        assert.deepEqual(await card.evaluate((step) => [step.querySelector('.cell-h .eyebrow'), step.querySelector('h2'), step.querySelector('.plan-h')].map((e) => e.textContent)), ['Practice', 'Quicksort', '2 problems · about 4 min']);
        assert.deepEqual(await card.locator('.acts button').filter({ visible: true }).allInnerTexts(), ['Start']);
        assert.equal(await card.locator('.plan').count(), 0, 'no steps to list');
        await inWords('the opening page');
        await take(`d-pages-practice-${place}`, 0, 'A practice set', host);
        await frame.locator('#settings-btn').click();
        assert.deepEqual(await frame.locator('#show-row label').allInnerTexts(), ['One step', 'Whole set']);
        await speaks('Settings');
        await frame.locator('#settings-btn').click();

        await press(frame);
        await card.locator('.answer').fill('15');
        await press(frame); // Check
        await press(frame); // Next problem
        await card.locator('.answer').fill('500');
        await press(frame); // Check
        await goTo(frame, 'recap');
        assert.equal(await card.locator('#explain-goal').textContent(), 'How would you solve a problem like these?');
        assert.deepEqual(await recapOf(frame), { tally: '1 correct 1 not quite', lists: { 'Go over these': ['1. Practice | Problem 2. You said “500”. | Not quite'] }, main: 'Review the 1' });
        await inWords('the recap');
        await take(`d-pages-practice-${place}`, 1, 'Its recap', host);
        await card.locator('#explain-text').fill('I count one split at a time.');
        await card.getByRole('button', { name: 'Send to Claude' }).click();
        await until(() => seen.messages, (sent) => sent.length === 1, 'the message');
        assert.match(seen.messages[0], /^Here is how I solve problems on Quicksort, in my own words\.\n\nI count one split at a time\.\n\n/);

        await bridge.sendToolResult({ content: [{ type: 'text', text: 'Two problems.' }] });
        const none = await until(() => wait(frame), ({ heading }) => heading === 'No practice set to show', 'the page to say there are none');
        assert.equal(none.topic, null, 'the subject went with its set');
        await inWords('with nothing to show');
      },
      { page: contents[0].text },
    );
    await save(`d-pages-practice-${place}`, PLACES[place].width);
  }
});
