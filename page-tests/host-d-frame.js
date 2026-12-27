// npm run test:host (this file: node --test page-tests/host-d-frame.js)
//
// The frame of the lesson, measured against docs/design/system.md, sections 3 and 4: the head with its tools, the steps
// down the side (the rail, whose names come out over the card), a phone's track of marks, Contents and Settings in the
// card's place, and the foot that sticks where the host gives the page its height. The student always sees where they are
// and how each step went, every part keeps its place from the opening card to the recap, and the next action is in reach.
// The problems a walk through the last version found in these parts are each a test here, named as they were there (keys-5,
// wide-2). What the rows say and do is page-tests/host-outline.js and host-map.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { useHost, results, browser, openHost, until, now, press, at, goTo, blockOf, quicksortOf, setWidth, steady, nextLine, claude, CHATS, paintChat, show, lowContrast, innerScrolls, SHOTS, snap, saveSheet, checkAs } from './harness.js';

useHost(['quicksort', 'balisong-y2k', 'python-basics']);

const CAPS = { updateModelContext: { text: {} }, message: { text: {} } };
const STYLES = ['claude', 'paper', 'bold'];
// Opens an example in a frame this wide. full: in the side panel or full screen (the page can't tell them apart), this
// tall, with this much of its end under Claude's message box (box), and of its start under what a phone has there (top);
// else in the chat, which lets it be as tall as the cap.
async function lessonIn({ width, height = 900, full = false, box = 0, top = 0, cap = null, theme = 'dark', touch = width < 600, example = 'quicksort', photo = null, lesson }, use) {
  const context = { ...claude(theme), displayMode: full ? 'fullscreen' : 'inline', availableDisplayModes: ['inline', 'fullscreen'], ...(box || top ? { safeAreaInsets: { top, right: 0, bottom: box, left: 0 } } : {}), ...(cap ? { containerDimensions: { maxHeight: cap } } : {}), ...(touch ? { platform: 'mobile', deviceCapabilities: { touch: true, hover: false } } : {}) };
  const host = await openHost(CAPS, context, { width, touch });
  const { tab, frame, seen } = host;
  tab.setDefaultTimeout(10000);
  try {
    await paintChat(tab, theme);
    await tab.setViewportSize({ width: full ? width : Math.max(800, width), height });
    if (full) {
      host.setContext({});
      await until(() => frame.evaluate(() => innerHeight), (h) => h === height, 'the frame to fill the window');
    }
    await tab.route(/cdn\.jsdelivr\.net/, () => {}); // Python is left loading
    await show(host, { example, photo, lesson });
    await tab.locator('#f').focus(); // the keyboard is in the lesson, as after a press in it
    await steady(frame);
    await use(host);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
}
// What shows the steps by name at this width: the rail's tool, over the card, or on a phone the bar, in its place.
const opener = (width) => (width < 600 ? '#segs' : '#map-btn');
const pick = async (frame, name, value) => {
  await frame.locator(`input[name="${name}"][value="${value}"]`).evaluate((input) => input.click());
  await steady(frame);
};
// Steps answered so that each result is in the lists: 1 read, 2 not tried, 3 right, 4 read, 5 missed, 8 skipped.
const RESULTS = { done: 1, none: 2, right: 3, wrong: 5, unsure: 8 };
async function answered({ frame }) {
  const quiz = blockOf('quicksort', 'quiz').questions[0];
  await goTo(frame, 'check');
  await now(frame).locator('.opt').nth(quiz.answer).click();
  await checkAs(frame, 'Sure');
  await goTo(frame, 'practice');
  await now(frame).locator('.answer').fill('1');
  await press(frame);
  await until(() => now(frame).locator('.band').textContent(), (t) => /^Not quite/.test(t), 'the miss');
  await goTo(frame, 'check-2');
  await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
  await goTo(frame, 'vs-2');
}

// ---- Where everything is ----------------------------------------------------------------------------------------------
// In the page: the left edge, the top (down the page) and the right edge of each part of the frame, null for one that does
// not show. The card is what is in its place: the open step's, Contents or Settings.
const places = async (frame) => {
  await steady(frame);
  return frame.evaluate(() => {
    scrollTo(0, 0);
    const place = (e) => {
      if (!e?.getClientRects().length) return null;
      const r = e.getBoundingClientRect();
      return [r.left, r.top + scrollY, r.right].map((v) => Math.round(v * 10) / 10);
    };
    const [title, track, ask, view, settings, steps, tool] = ['title-h', 'segs', 'ask-btn', 'full-btn', 'settings-btn', 'ol-box', 'map-btn'].map((id) => place(document.getElementById(id)));
    const card = place([...document.querySelectorAll('.step[data-state="now"] .cell, .panel')].find((e) => e.getClientRects().length));
    return { title, track, ask, view, settings, steps, tool, card };
  });
};
const moved = (was, is) => Object.keys(was).filter((part) => (was[part] === null) !== (is[part] === null) || was[part]?.some((v, i) => Math.abs(v - is[part][i]) > 1)).map((part) => `${part} from ${was[part]} to ${is[part]}`);

// The four widths, a phone's in the panel too, with the card's left edge and top as the system gives them, and the left
// edge of the steps beside it. shots: the scenes on the sheet that SHOTS saves of each.
const FRAMES = [
  { name: 'phone', width: 390, height: 844, corner: [16, 76] },
  { name: 'narrow panel', width: 390, height: 700, full: true, corner: [16, 76] },
  { name: 'panel', width: 620, height: 900, full: true, corner: [80, 68], steps: 16 },
  { name: 'chat', width: 717, corner: [80, 68], steps: 16 },
  { name: 'wide', width: 1280, height: 800, full: true, corner: [200, 84], steps: 120 },
];
for (const { name, corner, steps, ...where } of FRAMES) {
  test(`at ${where.width}px, ${where.full ? 'in the panel or full screen' : 'in the chat'}, the head, the steps down the side and the card keep their places from the opening card to the recap, through Settings and ${where.width < 600 ? 'Contents' : 'the names of the steps'}`, { timeout: 120000 }, async () => {
    await lessonIn({ ...where, photo: 'landscape' }, async ({ tab, frame, setContext }) => {
      const first = await places(frame);
      assert.deepEqual(first.card.slice(0, 2), corner, 'the card’s corner');
      assert.equal(first.title[0], steps ?? corner[0], 'the title starts at the page’s left edge');
      assert.equal(first.settings[2], first.card[2], 'the tools end at the card’s right edge');
      if (steps) assert.deepEqual(first.steps.slice(0, 2), [steps, corner[1]], 'the steps start level with the card, on the title’s edge');
      else assert.deepEqual([first.steps, first.tool], [null, null], 'nothing beside the card');
      const shots = [];
      const scrollbars = new Set();
      const stays = async (scene) => {
        const is = await places(frame);
        assert.deepEqual(moved(first, is), [], scene);
        scrollbars.add(await frame.evaluate(() => innerWidth - document.documentElement.clientWidth));
        if (SHOTS) shots.push({ name: scene, png: await snap(tab, frame) });
      };
      await stays('the opening card');
      const panels = async (from) => {
        for (const [scene, button, done] of [['Contents', '#segs', '#map-back'], ['Settings', '#settings-btn', '#settings-done']]) {
          if (scene === 'Contents' && where.width >= 600) continue; // the steps are beside the card there
          await frame.locator(button).click();
          await stays(`${scene}, from ${from}`);
          await frame.locator(done).click();
          await stays(`back on ${from}`);
        }
        if (where.width < 600) return;
        // The names come out to the right of the numbers, over the card, and all the rest is where it was.
        const numbers = () => frame.locator('#chips .n').evaluateAll((all) => all.map((n) => [n.getBoundingClientRect().left, n.getBoundingClientRect().top]));
        const were = await numbers();
        await frame.locator('#map-btn').click();
        const out = await places(frame);
        assert.deepEqual(moved({ ...first, steps: first.steps.slice(0, 2) }, out), [], `the names out, from ${from}`);
        assert.ok(out.steps[2] - out.steps[0] === 352 && out.steps[2] > out.card[0], `the names over the card: ${out.steps}`);
        assert.deepEqual(await numbers(), were, 'the numbers stay where they are');
        if (SHOTS) shots.push({ name: `the names, from ${from}`, png: await snap(tab, frame) });
        await frame.locator('#map-btn').click();
        await stays(`the names away, on ${from}`);
      };
      const { blocks } = results.quicksort.result.structuredContent.lesson;
      for (const [k, block] of blocks.entries()) {
        await goTo(frame, block.id);
        await stays(`step ${k + 1}`);
        if (SHOTS && where.full && k === 1) {
          await frame.evaluate(() => scrollTo(0, 240));
          await steady(frame);
          shots.push({ name: 'step 2, further down', png: await tab.screenshot() });
        }
        if (block.type === 'quiz') {
          await now(frame).locator('.opt').nth(block.questions[0].answer === 0 ? 1 : 0).click();
          await stays('an answer picked');
          await checkAs(frame, 'Sure');
          await stays('a miss');
          await panels('the miss');
        }
      }
      await goTo(frame, 'recap');
      await stays('the recap');
      await panels('the recap');
      await frame.locator('body').press('Alt+ArrowLeft');
      await stays('a review card');
      // In the panel a step taller than the window has a scrollbar that takes 15px, and a shorter one has none: neither
      // moved anything.
      if (where.full) {
        await tab.setViewportSize({ width: where.width, height: 360 });
        setContext({});
        await until(() => frame.evaluate(() => innerHeight), (h) => h === 360, 'a lower window');
        await stays('in a lower window');
      }
      assert.deepEqual([...scrollbars].sort(), where.full ? [0, 15] : [0]);
      if (SHOTS) {
        const shot = (scene) => shots.find((s) => s.name === scene);
        const named = where.width < 600 ? 'Contents, from the miss' : 'the names, from the miss';
        const scenes = where.width >= 1050 ? [['step 2'], [named], ['Settings, from the miss']] : [['the opening card'], ['step 2', 'step 2, further down'], [named], ['Settings, from the miss'], ['the recap']];
        await saveSheet(`d-frame-${name.replace(' ', '-')}`, scenes.map((column) => column.map(shot).filter(Boolean)), where.width);
      }
    });
  });
}

// ---- Nothing over the card but the names of the steps, and nothing that scrolls in a box ------------------------------------------------------------
// In the page: what lies over the card where it is in view, the steps down the side and in the track (how many there are,
// how many show, whether those are neighbours, and what the cut ends say), and how far the page goes past the frame's side.
const laid = (frame) =>
  frame.evaluate(() => {
    const shows = (e) => e.getClientRects().length > 0;
    const card = [...document.querySelectorAll('.step[data-state="now"] .cell, .panel')].find(shows);
    const c = card.getBoundingClientRect();
    const over = new Set();
    const [top, bottom] = [Math.max(c.top, 0) + 8, Math.min(c.bottom, innerHeight) - 8];
    for (let i = 0; i <= 12; i++) {
      for (let j = 0; j <= 24; j++) {
        const hit = document.elementFromPoint(c.left + 8 + ((c.width - 16) * i) / 12, top + ((bottom - top) * j) / 24);
        if (!hit || !card.contains(hit)) over.add(hit ? hit.id || hit.className || hit.localName : 'nothing');
      }
    }
    const row = (parts, ends) => {
      const all = parts.map(shows);
      const count = (end) => (shows(end) ? Number(end.textContent.match(/\+(\d+)/)[1]) : 0);
      return { all: all.length, shown: all.filter(Boolean).length, together: all.lastIndexOf(true) - all.indexOf(true) + 1 === all.filter(Boolean).length, ends: ends.map(count), before: all.indexOf(true), here: parts.some((part) => shows(part) && part.matches('[aria-current="step"], .now')) };
    };
    const side = document.getElementById('ol-box');
    const [up, ...slots] = document.getElementById('seg-track').children;
    const steps = shows(side) ? row([...document.querySelectorAll('#chips .chip')], ['more-up', 'more-down'].map((id) => document.getElementById(id))) : row(slots.slice(0, -1), [up, slots.at(-1)]);
    const s = side.getBoundingClientRect();
    return { over: [...over], steps, beside: !shows(side) || s.right <= c.left, sideEnds: !shows(side) || s.bottom + scrollY <= document.documentElement.scrollHeight, sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
for (const { name, corner, steps, ...where } of FRAMES.filter((f) => f.name !== 'narrow panel')) {
  test(`with 5, 12 and 20 steps at ${where.width}px, ${where.full ? 'in the panel or full screen' : 'in the chat'}, nothing lies over the card but the names of the steps, while they are out, and nothing scrolls in a box: the steps with no room are counted`, { timeout: 180000 }, async () => {
    for (const n of [5, 12, 20]) {
      await lessonIn({ ...where, cap: where.full ? null : 600, lesson: quicksortOf(n) }, async ({ frame }) => {
        const check = async (scene, names = false) => {
          await steady(frame);
          const what = `${n} steps, ${scene}`;
          const is = await laid(frame);
          if (names) is.over = is.over.filter((e) => !/^(ol-box|chips|chip|[nts]|disc|ic|more|more-(up|down))\b/.test(e));
          assert.deepEqual([is.over, is.beside, is.sideEnds, is.sideways], [[], !names, true, 0], what);
          assert.deepEqual(await innerScrolls(frame), [], what);
          const { all, shown, together, ends, before, here } = is.steps;
          assert.deepEqual([all, together, here], [n + 2, true, true], `${what}: ${JSON.stringify(is.steps)}`);
          assert.deepEqual([ends[0], ends[0] + shown + ends[1]], [before, all], `${what}: what does not show is counted: ${JSON.stringify(is.steps)}`);
          assert.ok(shown >= Math.min(all, 5), `${what}: ${shown} show`);
          return shown < all;
        };
        const { blocks } = quicksortOf(n);
        const cut = [await check('the opening card')];
        await frame.locator(opener(where.width)).click();
        cut.push(await check('the steps by name', where.width >= 600));
        await frame.locator(opener(where.width)).click();
        for (const k of [...new Set([1, 2, Math.ceil(n / 2), n])]) {
          await goTo(frame, blocks[k - 1].id);
          cut.push(await check(`step ${k}`));
        }
        for (const button of [opener(where.width), '#settings-btn']) {
          await frame.locator(button).click();
          cut.push(await check(`${button} on the last step`, button === '#map-btn'));
          await frame.locator(button).click();
        }
        await goTo(frame, 'recap');
        cut.push(await check('the recap'));
        // Seven rows always have room. Twenty-two do not, but beside a card as tall as they are.
        assert.equal(cut.includes(true), n === 20 || (n === 12 && !where.full), `${n} steps: ${cut}`);
      });
    }
  });
}

// Scrollbars take room in this browser, as on Windows, and a code box with a line too long for it has one under its lines.
// Were the box laid out again with nothing in it changed, it would get one at its side too, over the end of that line. So
// the frame's height, which in the chat goes with the card, changes nothing for it.
test('a code box with a line too long for it gets no bar at its side as the frame passes 550px: in the chat, which makes it as tall as the card, and in a panel’s window made lower and taller again', { timeout: 120000 }, async () => {
  const program = (last) => [...Array(9).fill('n = 5'), last].join('\n');
  const LONG = 'print(n, n * n)  # this line is too long for the box in the widest panel that has a phone’s layout';
  const longer = { blocks: results['python-basics'].result.structuredContent.lesson.blocks.map((b) => (b.type === 'code' ? { ...b, code: program(LONG) } : b)) };
  // The bar under its lines and the one at its side, whether the long line goes on to the right, and the fade over its end.
  const box = (frame) =>
    now(frame).locator('.code-edit').evaluate((code) => ({ under: code.offsetHeight > code.clientHeight, atItsSide: code.offsetWidth - code.clientWidth, goesOn: code.scrollWidth - code.scrollLeft - code.clientWidth > 1, fade: code.closest('.code-wrap').matches('.more') }));
  // Typed, a line more would change the box itself. The caret is at the end of the long line, which so is in sight.
  const type = (frame) => now(frame).locator('.code-edit').fill(program(`${LONG}, even with a pointer`));
  const typed = { under: true, atItsSide: 0, goesOn: false, fade: false };
  const tall = (frame, ok) => until(() => frame.evaluate(() => innerHeight), ok, 'the frame to change height');
  for (const lesson of [undefined, longer]) {
    await lessonIn({ width: 390, touch: false, example: 'python-basics', lesson }, async ({ tab, frame, seen, setContext }) => {
      // What the page does while the chat has yet to fit the frame to it, 500px tall. Then the chat does.
      const grows = async (does) => {
        seen.held = true;
        await tab.evaluate(() => (document.getElementById('f').style.height = '500px'));
        await tall(frame, (h) => h === 500);
        await does();
        await steady(frame);
        const was = await frame.locator('#nb').getAttribute('class');
        seen.held = false;
        setContext({});
        await tall(frame, (h) => h > 550);
        await steady(frame);
        assert.equal(await frame.locator('#nb').getAttribute('class'), was, 'the page says nothing of its height to its rules');
        return box(frame);
      };
      await goTo(frame, 'indexes');
      const opened = await grows(() => press(frame));
      assert.equal(await at(frame), 'step-predict-list');
      assert.equal(opened.atItsSide, 0, 'as its step opens, from the one before');
      if (!lesson) return;
      assert.deepEqual(opened, { under: true, atItsSide: 0, goesOn: true, fade: true }, 'longer code, as its step opens');
      await goTo(frame, 'squares');
      assert.deepEqual(await grows(() => type(frame)), typed, 'as a long line is typed');
    });
  }
  for (const width of [420, 590]) {
    await lessonIn({ width, height: 700, full: true, touch: false, example: 'python-basics', lesson: longer }, async ({ tab, frame, setContext }) => {
      await goTo(frame, 'squares');
      await type(frame);
      await steady(frame);
      const is = [await box(frame)];
      for (const height of [540, 700]) {
        await tab.setViewportSize({ width, height });
        setContext({});
        await tall(frame, (h) => h === height);
        await steady(frame);
        is.push(await box(frame));
      }
      assert.deepEqual(is, Array(3).fill(typed), `at ${width}px`);
    });
  }
});

// ---- The next action, always in reach ---------------------------------------------------------------------------------
// In the page: whether the card's main button is in view whole, with nothing over it, 16px or more over the end of the
// view or of what the host lays over it (box); and how far down the page is.
const mainInView = (frame, box = 0) =>
  frame.evaluate((box) => {
    const main = [...document.querySelectorAll('.step[data-state="now"] [data-primary], .panel [data-primary]')].find((e) => e.getClientRects().length);
    if (!main) return { main: null };
    const r = main.getBoundingClientRect();
    const free = [0.1, 0.5, 0.9].every((x) => [0.2, 0.8].every((y) => main.contains(document.elementFromPoint(r.left + r.width * x, r.top + r.height * y))));
    return { main: main.textContent.trim(), free, over: Math.round((innerHeight - box - r.bottom) * 10) / 10, top: r.top, y: scrollY };
  }, box);
for (const [width, height, box] of [[620, 900, 0], [420, 700, 0], [1280, 800, 0], [620, 700, 96], [390, 844, 120]]) {
  test(`in a frame of ${width} by ${height}${box ? ` with Claude's message box over its last ${box}px` : ''}, the main button of every step is in view as the step opens, and so is Settings', and Contents' on a phone`, { timeout: 180000 }, async () => {
    for (const example of ['quicksort', 'balisong-y2k', 'python-basics']) {
      await lessonIn({ width, height, box, full: true, example, photo: 'portrait' }, async ({ frame }) => {
        const inView = async (scene) => {
          await steady(frame);
          const is = await mainInView(frame, box);
          assert.ok(is.main !== null && is.free && is.over >= 16 && is.top >= 0, `${example}, ${scene}: ${JSON.stringify(is)}`);
          return is;
        };
        assert.equal((await inView('the opening card')).y, 0);
        const { blocks } = results[example].result.structuredContent.lesson;
        for (const { id } of [...blocks, { id: 'recap' }]) {
          await goTo(frame, id);
          assert.equal((await inView(id)).y, 0, `${id}: without scrolling`);
        }
        for (const button of [...(width < 600 ? ['#segs'] : []), '#settings-btn']) {
          await frame.locator(button).click();
          await inView(button);
          await frame.locator(button).click();
        }
      });
    }
  });
}

test('the foot stays at the end of the view while its card goes on, on a ground that hides what goes under it, and comes to rest at the card’s end; in the chat nothing stays', { timeout: 60000 }, async () => {
  const box = 60;
  await lessonIn({ width: 620, height: 700, box, full: true }, async ({ tab, frame }) => {
    await goTo(frame, 'run');
    await steady(frame);
    const foot = () =>
      frame.evaluate(() => {
        const acts = document.querySelector('.step[data-state="now"] .acts');
        const [a, c] = [acts, acts.parentElement].map((e) => e.getBoundingClientRect());
        // What shows in the card's margin, beside the foot and under it: the foot's own ground, or the card.
        const under = [[c.left + 4, a.top + 8], [c.left + c.width / 2, a.bottom + 4], [c.left + c.width / 2, innerHeight - 2]].map(([x, y]) => document.elementFromPoint(x, y) === acts);
        return { rests: Math.round(innerHeight - a.bottom), stuck: acts.matches('.stuck'), under, card: Math.round(c.bottom - a.bottom) };
      });
    const up = await foot();
    assert.deepEqual([up.rests, up.stuck, up.under], [box + 16, true, [true, true, true]], `over the message box: ${JSON.stringify(up)}`);
    // Its own buttons are in view with it: the keyboard goes to them, and the page stays.
    for (const button of await now(frame).locator('.acts button').all()) await button.focus();
    assert.equal(await frame.evaluate(() => scrollY), 0);
    await frame.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await until(foot, (f) => !f.stuck, 'the foot to come to rest');
    assert.equal((await foot()).card, 25, 'in its place in the card: its padding and its edge');
    // The page's end is over the message box, too.
    assert.ok(await frame.evaluate((box) => document.querySelector('.step[data-state="now"] .cell').getBoundingClientRect().bottom <= innerHeight - box - 16, box));
    // Back in the chat, which scrolls the page itself, nothing sticks: not the foot, the steps or a phone's bar.
    await tab.setViewportSize({ width: 800, height: 900 });
    await frame.locator('#full-btn').click();
    await until(() => frame.evaluate(() => document.documentElement.dataset.display), (d) => d === 'inline', 'the page back in the chat');
    for (const width of [717, 390]) {
      await setWidth(tab, frame, width);
      assert.deepEqual(await frame.evaluate(() => [...document.querySelectorAll('#nb *')].filter((e) => e.checkVisibility() && /sticky|fixed/.test(getComputedStyle(e).position) && !e.matches('tbody th, .steps-rig')).map((e) => e.id || e.className)), [], `at ${width}px`);
    }
  });
});

test('while text of the step is under the foot a shade over its rule says so, and in its left slot “More below” brings it up; once the end was in sight what comes next stands there, for good; the main button is as ever', { timeout: 60000 }, async () => {
  const text = 'It picks one name as the pivot and puts the smaller names before it. Then it does the same on each side of the pivot. A side of one name is in order.';
  const blocks = [{ type: 'cycle', id: 'round', title: 'Round and round', loop: false, stages: ['Pick', 'Compare', 'Swap', 'Split', 'Again'].map((name) => ({ name, text: `${text} ${text}` })), sources: [1] }, blockOf('quicksort', 'quiz')];
  const after = `Next 2 ${blocks[1].title}`;
  const foot = (frame) =>
    frame.evaluate(() => {
      const card = document.querySelector('.step[data-state="now"] .cell');
      const [acts, main, body, sources] = ['.acts', '[data-primary]', '.body', '.cites'].map((part) => card.querySelector(part).getBoundingClientRect());
      return { shade: getComputedStyle(card.querySelector('.acts'), '::before').boxShadow !== 'none', main: [main.left, main.top, main.width].map(Math.round), under: Math.round(body.bottom - acts.top), sources: Math.round(sources.bottom - acts.top), high: acts.height };
    });
  await lessonIn({ width: 1280, height: 800, full: true, theme: 'light', lesson: { blocks } }, async ({ tab, frame }) => {
    await goTo(frame, 'round');
    await steady(frame);
    const aloud = () => frame.locator('#announce').textContent();
    const [first, said, line] = [await foot(frame), await aloud(), frame.locator('#next')];
    assert.ok(first.under > 60, `a stage is under the foot: ${JSON.stringify(first)}`);
    assert.deepEqual([await nextLine(frame), first.shade], ['More below', true]);
    await line.focus();
    await tab.keyboard.press('Enter');
    await until(() => nextLine(frame), (words) => words === after, 'what comes next, with the end in sight');
    await steady(frame);
    const end = await foot(frame);
    assert.ok(end.under <= 0 && !end.shade, `all of it is over the foot, with no shade: ${JSON.stringify(end)}`);
    assert.deepEqual([await at(frame), await line.evaluate((e) => e === document.activeElement), await aloud()], ['step-round', true, said], 'the same step, the keyboard where it was, and nothing said');
    await frame.evaluate(() => scrollTo(0, 0));
    await until(() => foot(frame), ({ shade }) => shade, 'the shade again with the text under the foot');
    assert.deepEqual([await nextLine(frame), (await foot(frame)).main], [after, first.main], 'what was read is not asked for again, and the main button is where it was');
    await line.click();
    assert.equal(await at(frame), 'step-check');
  });
  await lessonIn({ width: 1280, height: 800, full: true, lesson: { blocks } }, async ({ tab, frame, setContext }) => {
    const tall = async (height) => {
      await tab.setViewportSize({ width: 1280, height });
      setContext({ displayMode: 'fullscreen' });
    };
    await goTo(frame, 'round');
    await steady(frame);
    // With only the sources under it there is nothing more to read.
    await tall(Math.ceil(800 + (await foot(frame)).under + 6));
    await until(() => foot(frame), ({ under, sources, shade }) => under <= 0 && sources > 0 && !shade, 'only the sources under the foot, with no shade');
    assert.equal(await nextLine(frame), after);
    await tall(800);
    await until(() => nextLine(frame), (words) => words === 'More below', 'more to read again');
    await now(frame).locator('.cell-h h2').focus();
    await tab.keyboard.press('Enter');
    assert.equal(await at(frame), 'step-check', 'Enter goes on, with text under the foot too');
  });
  // On a phone, where the line is under the card, the shade says it.
  await lessonIn({ width: 390, height: 844, full: true, lesson: { blocks } }, async ({ frame }) => {
    await goTo(frame, 'round');
    await steady(frame);
    assert.deepEqual([await nextLine(frame), (await foot(frame)).shade], [after, true]);
    await frame.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await until(() => foot(frame), ({ shade }) => !shade, 'no shade at the end');
  });
  await lessonIn({ width: 717, lesson: { blocks } }, async ({ frame }) => {
    await goTo(frame, 'round');
    await steady(frame);
    assert.deepEqual([await nextLine(frame), (await foot(frame)).shade], [after, false], 'in the chat nothing is under it');
  });
  // The rows of Contents go under its foot the same way.
  await lessonIn({ width: 390, height: 500, full: true }, async ({ frame }) => {
    await frame.locator('#segs').click();
    const contents = () =>
      frame.evaluate(() => {
        const [list, acts] = [document.querySelector('#map-list'), document.querySelector('#step-map > .acts')];
        return { under: Math.round(list.getBoundingClientRect().bottom - acts.getBoundingClientRect().top), shade: getComputedStyle(acts, '::before').boxShadow !== 'none' };
      });
    await until(contents, ({ under, shade }) => under > 12 && shade, 'the shade over the foot of Contents');
    await frame.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await until(contents, ({ under, shade }) => under <= 0 && !shade, 'no shade at its end');
  });
});

test('Ask is in reach on every card of the whole lesson: the head stays in view over them, and its list opens on the card they read', { timeout: 60000 }, async () => {
  for (const width of [1280, 717, 390]) {
    await lessonIn({ width, height: 800, full: true, theme: width === 717 ? 'light' : 'dark' }, async ({ tab, frame }) => {
      await frame.locator('#settings-btn').click();
      await pick(frame, 'view', 'whole');
      await frame.locator('#settings-done').click();
      for (const id of ['vs', 'practice']) {
        const { x, y, by } = await frame.evaluate((step) => {
          const r = document.getElementById(step).getBoundingClientRect();
          return { x: r.left + 4, y: innerHeight / 2, by: r.top - 100 };
        }, `step-${id}`);
        await tab.mouse.move(x, y);
        await tab.mouse.wheel(0, by);
        await until(() => frame.evaluate(() => document.querySelector('#map-list [aria-current="step"]').dataset.step), (step) => step === id, `them to be on ${id}`);
        const head = await frame.evaluate(() => {
          const [h, ask, card] = [document.getElementById('head'), document.getElementById('ask-btn'), document.querySelector('#map-list [aria-current="step"]')].map((e) => e.getBoundingClientRect());
          return { top: h.top, ask: document.getElementById('ask-btn').contains(document.elementFromPoint(ask.left + 8, ask.top + ask.height / 2)), stuck: document.getElementById('head').matches('.stuck') };
        });
        assert.deepEqual(head, { top: 8, ask: true, stuck: true }, `${width}px, on ${id}`);
        await frame.locator('#ask-btn').click();
        const list = await frame.locator('.ask-list:not([hidden])').evaluate((l) => ({ step: l.closest('.step').id, top: l.getBoundingClientRect().top, bottom: l.getBoundingClientRect().bottom, under: document.getElementById('head').getBoundingClientRect().bottom, view: innerHeight }));
        assert.equal(list.step, `step-${id}`, `${width}px`);
        assert.ok(list.top >= list.under && list.bottom <= list.view, `${width}px: the list is in view under the head: ${JSON.stringify(list)}`);
        if (SHOTS && id === 'practice') await tab.screenshot({ path: join(SHOTS, `d-frame-whole-${width}.png`) });
        await tab.keyboard.press('Escape');
      }
    });
  }
});

test('the head that stays is one plain ground in every style: the title and the tools have none of their own on it', { timeout: 60000 }, async () => {
  for (const [width, theme] of [[390, 'light'], [717, 'dark'], [1280, 'light']]) {
    await lessonIn({ width, height: 700, full: true, theme }, async ({ tab, frame }) => {
      await goTo(frame, 'run');
      if (width > 390) await pick(frame, 'view', 'whole');
      for (const style of STYLES) {
        await pick(frame, 'style', style);
        await frame.evaluate(() => scrollBy(0, 100));
        await steady(frame);
        const { stuck, parts } = await frame.evaluate(() => {
          const box = (id) => document.getElementById(id).getBoundingClientRect();
          // The head's own ground, just before Ask. Then what is behind each part: above the title's letters, before the
          // track on a phone, and in the corner of each tool, inside its edge.
          const [ask, title, track] = ['ask-btn', 'title', 'segs'].map(box);
          const parts = [[ask.left - 6, ask.top + 8, 3, 3], [title.left + 2, title.top, 40, 2], ...(track.width ? [[track.left + 2, track.top + track.height / 2, 3, 3]] : [])];
          return { stuck: document.getElementById('head').matches('.stuck'), parts: [...parts, ...['ask-btn', 'full-btn', 'settings-btn'].map(box).map((r) => [r.left + 5, r.top + 5, 3, 3])] };
        });
        assert.ok(stuck, `${style} at ${width}px`);
        const grounds = (await drawn(await tab.screenshot(), width, parts)).map((part) => [...new Set(part.map((v) => v.toFixed(3)))].join(' '));
        assert.deepEqual(new Set(grounds).size, 1, `${style}, ${theme} at ${width}px: ${grounds.join(', ')}`);
      }
    });
  }
});

// ---- By the keyboard, clear of what sticks ------------------------------------------------------------------------------
// In the page: what the keyboard is on in a card or a panel, or the Next line under it, and how much of it and its ring the
// head and the foot hide where they stick, or the view's ends, the last under Claude's message box (a choice's own button is
// hidden in its label). typed: of the line being typed in a text box. Null once it has left the cards.
const keysOn = (frame, { typed = false } = {}) =>
  frame.evaluate((typed) => {
    const on = document.activeElement;
    const card = on.closest('.cell, .next');
    if (!card) return null;
    const part = on.closest('label') ?? on;
    const [head, foot] = [document.getElementById('head'), card.querySelector(':scope > .acts')];
    const sticks = (e) => e?.checkVisibility() && getComputedStyle(e).position === 'sticky';
    const box = (e) => e.getBoundingClientRect();
    const view = innerHeight - (parseFloat(document.documentElement.style.getPropertyValue('--safe-bottom')) || 0);
    const [top, end] = [sticks(head) ? box(head).bottom : 0, sticks(foot) && !foot.contains(on) ? box(foot).top : view];
    const { outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(part);
    const ring = outlineStyle === 'none' ? 0 : Math.max(0, parseFloat(outlineWidth) + parseFloat(outlineOffset));
    let [from, to] = [box(part).top - ring, box(part).bottom + ring];
    if (typed) {
      const css = getComputedStyle(on);
      const line = parseFloat(css.lineHeight);
      from = box(on).top + parseFloat(css.borderTopWidth) + parseFloat(css.paddingTop) + (on.value.slice(0, on.selectionEnd).split('\n').length - 1) * line - on.scrollTop;
      to = from + line;
    }
    const hidden = Math.round(Math.max(0, top - from) + Math.max(0, to - end));
    return { card: card.closest('.step, .panel, .next').id, name: (on.getAttribute('aria-label') ?? part.textContent.trim()) || on.id, hidden };
  }, typed);
// By this key from where the keyboard is, as far as it goes in the cards, or this many times: what it stopped at.
async function byKeys({ tab, frame }, key, most = 200) {
  const stops = [];
  while (stops.length < most) {
    // In a box of code Tab indents, until Esc lets it leave.
    if (await frame.evaluate(() => document.activeElement.matches('textarea'))) await tab.keyboard.press('Escape');
    await tab.keyboard.press(key);
    await steady(frame);
    const is = await keysOn(frame);
    if (!is) break;
    stops.push(is);
  }
  return stops;
}
const isHidden = (stop) => stop.hidden > 0;
// To the first or the last thing to press in the cards.
const toEnd = (frame, last) =>
  frame.evaluate((last) => {
    const all = [...document.querySelectorAll('#cards :is(a[href], button, input, textarea, select, summary)')].filter((e) => e.checkVisibility() && !e.disabled && e.tabIndex >= 0);
    all.at(last ? -1 : 0).focus();
  }, last);
for (const [width, height, box] of [[620, 700, 0], [1280, 800, 0], [420, 700, 110]]) {
  test(`gone through by Tab and back by Shift+Tab, the whole lesson at ${width} by ${height}${box ? ', over Claude’s message box,' : ''} shows each thing to press whole, under the head that sticks there`, { timeout: 360000 }, async () => {
    for (const example of ['quicksort', 'balisong-y2k', 'python-basics']) {
      await lessonIn({ width, height, box, full: true, touch: false, example }, async (host) => {
        const { frame } = host;
        await pick(frame, 'view', 'whole');
        for (const [key, last] of [['Tab', 'step-recap'], ['Shift+Tab', 'step-goal']]) {
          await toEnd(frame, key !== 'Tab');
          const stops = await byKeys(host, key);
          assert.ok(stops.length >= 25 && stops.at(-1).card === last, `${example}, ${key}: ${stops.length} stops, the last in ${stops.at(-1).card}`);
          assert.deepEqual(stops.filter(isHidden), [], `${example}, ${key}`);
        }
      });
    }
  });
}
test('on a phone in full screen, over Claude’s message box, the run and the settings gone back through by Shift+Tab, and Contents by the arrows, show each thing to press whole, between the head and the foot', { timeout: 120000 }, async () => {
  for (const [text, box, folds] of [['normal', 110, 'closed'], ['larger', 90, 'open']]) {
    await lessonIn({ width: 420, height: 640, box, full: true, touch: false, lesson: quicksortOf(12) }, async (host) => {
      const { frame } = host;
      const what = `${text} text, the folds ${folds}`;
      const backFrom = async (main) => {
        await frame.locator(main).evaluate((b, open) => {
          for (const fold of b.closest('.cell').querySelectorAll('details')) fold.open = open;
          b.focus();
        }, folds === 'open');
        return byKeys(host, 'Shift+Tab');
      };
      await pick(frame, 'text', text);
      await goTo(frame, 'run');
      const run = await backFrom('#step-run [data-primary]');
      await toEnd(frame, false); // where the way back ends: the first thing to press in the card
      assert.deepEqual([run.at(-1).name, run.filter(isHidden)], [(await keysOn(frame)).name, []], `${what}, the run: ${run.length} stops`);
      await frame.locator('#settings-btn').click();
      const settings = await backFrom('#settings-done');
      assert.deepEqual([settings.length >= 8, settings.filter(isHidden)], [true, []], `${what}, the settings: ${settings.length} stops`);
      await frame.locator('#segs').click();
      const rows = [...(await byKeys(host, 'End', 1)), ...(await byKeys(host, 'ArrowUp', 13))];
      assert.match(rows.at(-1).name, /^Goal/, `${what}: up Contents to its first row`);
      assert.deepEqual(rows.filter(isHidden), [], what);
    });
  }
});

test('on a phone in full screen the Next line under the card, gone on to by Tab, shows over Claude’s message box', { timeout: 60000 }, async () => {
  const box = 110;
  await lessonIn({ width: 420, height: 900, box, full: true, touch: false }, async (host) => {
    const { tab, frame, setContext } = host;
    for (const id of ['idea', 'vs']) {
      await goTo(frame, id);
      // The view ends a little under the line, which is in it, but for the message box.
      const height = await frame.locator('#next').evaluate((line) => Math.round(line.getBoundingClientRect().bottom + scrollY) + 20);
      await tab.setViewportSize({ width: 420, height });
      setContext({});
      await until(() => frame.evaluate(() => innerHeight), (h) => h === height, 'the view to end there');
      await now(frame).locator('[data-primary]').focus();
      assert.deepEqual((await byKeys(host, 'Tab', 1)).map(({ card, hidden }) => ({ card, hidden })), [{ card: 'next', hidden: 0 }], id);
    }
  });
});

// The browser brings only the line to type on into view, and doesn't know what sticks over it.
const BOXES = '#cards :is(textarea, input:not([type="radio"], [type="checkbox"], [type="range"]))';
test('a text box gone back to by Shift+Tab from under the head that sticks, or on to by Tab from behind the foot, shows whole between them', { timeout: 240000 }, async () => {
  for (const [width, height] of [[620, 700], [1280, 800], [420, 700]]) {
    await lessonIn({ width, height, full: true, touch: false, example: 'python-basics' }, async (host) => {
      const { frame } = host;
      await pick(frame, 'view', 'whole');
      const boxes = await frame.locator(BOXES).evaluateAll((all) => all.filter((e) => e.checkVisibility() && !e.readOnly).length);
      assert.ok(boxes >= 5, `${boxes} text boxes`);
      for (let i = 0; i < boxes; i++) {
        for (const under of [5, 30, 60]) {
          // On the control after it, with the page scrolled so that the box has its top this far under the head's end.
          await frame.evaluate(([boxes, i, under]) => {
            const shown = (s) => [...document.querySelectorAll(s)].filter((e) => e.checkVisibility() && !e.disabled && e.tabIndex >= 0);
            const box = shown(boxes).filter((e) => !e.readOnly)[i];
            const all = shown('#cards :is(a[href], button, input, textarea, select, summary)');
            all[all.indexOf(box) + 1].focus({ preventScroll: true });
            const head = document.getElementById('head');
            scrollTo(0, scrollY + box.getBoundingClientRect().top - head.offsetHeight - parseFloat(getComputedStyle(head).top) + under);
          }, [BOXES, i, under]);
          const [stop] = await byKeys(host, 'Shift+Tab', 1);
          assert.equal(stop.hidden, 0, `box ${i} at ${width}px, ${under}px under the head: ${JSON.stringify(stop)}`);
        }
      }
    });
  }
  // One step at a time, a guess at what longer and longer code prints: its box starts over the foot, behind it and past it.
  const guess = blockOf('python-basics', 'code');
  const blocks = [3, 4, 5, 7, 9, 12, 16].map((n) => ({ ...guess, id: `guess-${n}`, code: Array.from({ length: n }, (_, k) => `print(${k})`).join('\n') }));
  for (const [width, height, box] of [[420, 640, 110], [620, 700, 0], [1280, 560, 0]]) {
    await lessonIn({ width, height, box, full: true, touch: false, example: 'python-basics', lesson: { blocks } }, async (host) => {
      const { frame } = host;
      for (const { id } of blocks) {
        await goTo(frame, id);
        await now(frame).locator('h2').focus();
        while (!(await frame.evaluate(() => document.activeElement.matches('.code-guess')))) await byKeys(host, 'Tab', 1);
        const on = await keysOn(frame);
        assert.deepEqual([on.card, on.hidden], [`step-${id}`, 0], `${id} at ${width}px`);
      }
    });
  }
});

test('code typed in a box that grows with it stays in view, over the foot and Claude’s message box, and so does the line gone back up to, under the head', { timeout: 120000 }, async () => {
  for (const [width, height, box] of [[420, 640, 110], [620, 700, 0], [1280, 800, 0]]) {
    await lessonIn({ width, height, box, full: true, touch: false, example: 'python-basics' }, async ({ tab, frame }) => {
      await goTo(frame, 'total');
      await now(frame).locator('.code-edit').evaluate((code) => {
        code.focus();
        code.setSelectionRange(code.value.length, code.value.length);
      });
      const keys = [...Array.from({ length: 24 }, () => ['x', 'Enter']).flat(), ...Array(26).fill('ArrowUp')];
      const behind = [];
      for (const [k, key] of keys.entries()) {
        await tab.keyboard.press(key);
        await steady(frame);
        const { hidden } = await keysOn(frame, { typed: true });
        if (hidden) behind.push({ k, key, hidden });
      }
      assert.deepEqual(behind, [], `at ${width}px`);
    });
  }
});

// How much of the view the host leaves clear of what it lays over its two ends.
const clear = (frame) => frame.evaluate(() => ['top', 'bottom'].reduce((height, side) => height - (parseFloat(document.documentElement.style.getPropertyValue(`--safe-${side}`)) || 0), innerHeight));
// A phone's keyboard takes this many pixels of a view this tall, whose end is under Claude's message box (box). An app may
// say so either way: the frame gets shorter, or the inset at its end deeper.
const KEYBOARDS = {
  'a shorter frame': async ({ tab, setContext }, { height }, px) => {
    await tab.setViewportSize({ width: 390, height: height - px });
    setContext({});
  },
  'a deeper inset': async ({ setContext }, { box, top = 0 }, px) => setContext({ safeAreaInsets: { top, right: 0, bottom: box + px, left: 0 } }),
};
async function keyboardUp(host, how, view, px) {
  await KEYBOARDS[how](host, view, px);
  await until(() => clear(host.frame), (h) => h === view.height - view.box - (view.top ?? 0) - px, how);
  await steady(host.frame);
}
test('on a phone in full screen, a text box tapped stays in view, with the main button, as the phone’s keyboard takes half the view, until the student scrolls; tapped again it is back', { timeout: 120000 }, async () => {
  const phone = { width: 390, height: 780, box: 90 };
  for (const [example, id, field, view] of [['python-basics', 'predict-list', '.code-guess', 'steps'], ['quicksort', 'practice', '.answer', 'steps'], ['quicksort', 'practice', '.answer', 'whole']]) {
    for (const how of Object.keys(KEYBOARDS)) {
      await lessonIn({ ...phone, full: true, example }, async (host) => {
        const { tab, frame } = host;
        const keyboard = (px) => keyboardUp(host, how, phone, px);
        const y = () => frame.evaluate(() => scrollY);
        const step = frame.locator(`#step-${id}`);
        const shows = async (what) => {
          const { hidden } = await keysOn(frame);
          const go = await step.locator('[data-primary]').evaluate((b) => b.getBoundingClientRect().bottom <= innerHeight - parseFloat(document.documentElement.style.getPropertyValue('--safe-bottom')));
          assert.deepEqual({ hidden, go }, { hidden: 0, go: true }, `${id}, ${view}, ${how}: ${what}`);
        };
        await goTo(frame, id);
        if (view === 'whole') await pick(frame, 'view', view);
        const tap = () => step.locator(field).tap();
        await tap();
        await keyboard(300);
        await shows('over the keyboard');
        // Up to read the question again, and the keyboard away and back.
        await tab.mouse.move(195, 150);
        await tab.mouse.wheel(0, -20000);
        await until(y, (px) => px === 0, 'the page scrolled to its top');
        await keyboard(0);
        await keyboard(300);
        assert.equal(await y(), 0, `${id}, ${view}, ${how}: the page stays where the student scrolled it`);
        await keyboard(0);
        await tap();
        await keyboard(300);
        await shows('tapped again');
      });
    }
  }
});

test('on a phone in full screen, the box for the count is in view as Try it opens under the 3D model, and stays in view as the phone’s keyboard comes up and a count is typed; with less than 550px of the view clear the model gives it its room', { timeout: 240000 }, async () => {
  for (const [height, px, box, top = 0] of [[560, 220, 90], [640, 260, 90], [650, 260, 90, 47], [780, 300, 90], [844, 320, 0]]) {
    for (const how of Object.keys(KEYBOARDS)) {
      await lessonIn({ width: 390, height, box, top, full: true, example: 'balisong-y2k' }, async (host) => {
        const { tab, frame } = host;
        await goTo(frame, 'how');
        const count = now(frame).locator('.try-it input');
        while (!(await count.isVisible())) await press(frame);
        // The box has the keyboard, and shows whole: nothing is over it, from one end to the other. The model is over it in
        // the view, or is gone from it.
        const shows = async (what) => {
          await steady(frame);
          const { over, model } = await count.evaluate((field) => {
            const r = field.getBoundingClientRect();
            const rig = field.closest('.steps-body').querySelector('.steps-rig').getBoundingClientRect();
            const head = document.getElementById('head').getBoundingClientRect();
            const end = innerHeight - (parseFloat(document.documentElement.style.getPropertyValue('--safe-bottom')) || 0);
            const at = [r.top + 2, (r.top + r.bottom) / 2, r.bottom - 2].map((y) => (y < end ? document.elementFromPoint(r.left + r.width / 2, y) : null));
            return { over: at.map((e) => (e === field ? 'the box' : e?.className ?? 'nothing')), model: rig.top >= head.bottom && rig.bottom <= r.top ? 'over the box' : rig.bottom <= head.top ? 'gone' : 'in the way' };
          });
          assert.ok(await count.evaluate((field) => field === document.activeElement), what);
          assert.deepEqual({ over, model }, { over: ['the box', 'the box', 'the box'], model: (await clear(frame)) < 550 ? 'gone' : 'over the box' }, `${height}px, ${how}: ${what}`);
        };
        await shows('as Try it opens');
        await keyboardUp(host, how, { height, box, top }, px);
        await shows('over the keyboard');
        await tab.keyboard.type('7');
        await shows('over the keyboard, with a count');
      });
    }
  }
});

test('a press of the mouse in a text box partly behind the foot leaves the caret where it was pressed, with nothing selected, and then the box is in view whole; in one taller than the view, the line pressed stays where it is', { timeout: 60000 }, async () => {
  for (const [lines, pressed] of [[14, 11], [24, 15]]) {
    const tall = lines === 24;
    await lessonIn({ width: 620, height: 520, full: true, touch: false, example: 'python-basics' }, async ({ tab, frame }) => {
      await goTo(frame, 'total');
      const code = now(frame).locator('.code-edit');
      await code.fill(Array.from({ length: lines }, (_, k) => `x = ${k}`).join('\n'));
      await now(frame).locator('h2').click(); // they left it
      // The page scrolled so that the foot begins just under the line to press.
      const [x, y, behind] = await code.evaluate((box, pressed) => {
        const foot = box.closest('.cell').querySelector(':scope > .acts').getBoundingClientRect().top;
        const line = parseFloat(getComputedStyle(box).lineHeight);
        const its = () => box.getBoundingClientRect().top + parseFloat(getComputedStyle(box).paddingTop) + (pressed - 1) * line;
        scrollBy(0, its() + line - foot);
        return [box.getBoundingClientRect().left + 200, its() + line / 2, box.getBoundingClientRect().bottom - foot];
      }, pressed);
      assert.ok(behind > 60, `${behind}px of the box behind the foot`);
      // The hand moves a little as it presses.
      const was = await frame.evaluate(() => scrollY);
      await tab.mouse.move(x, y);
      await tab.mouse.down();
      await steady(frame);
      await tab.mouse.move(x + 1, y);
      await tab.mouse.up();
      await steady(frame);
      const { selected, line } = await code.evaluate((box) => ({ selected: box.selectionEnd - box.selectionStart, line: box.value.slice(0, box.selectionEnd).split('\n').length }));
      const { hidden } = await keysOn(frame, { typed: tall });
      assert.deepEqual({ selected, line, hidden }, { selected: 0, line: pressed, hidden: 0 }, `${lines} lines`);
      if (tall) assert.equal(await frame.evaluate(() => scrollY), was, 'the page stays');
    });
  }
});

test('Settings is a card with a row a setting, the choices on one edge; Enter is Done; Start over asks first, and keeps the answers unless told to clear them', { timeout: 60000 }, async () => {
  for (const [width, full] of [[717, false], [390, false], [620, true], [1280, true]]) {
    await lessonIn({ width, full }, async ({ tab, frame }) => {
      await goTo(frame, 'check');
      await now(frame).locator('.opt').first().click();
      await checkAs(frame, 'Sure');
      await frame.locator('#settings-btn').click();
      const rows = await frame.evaluate(() =>
        [...document.querySelectorAll('#settings fieldset')].filter((f) => f.checkVisibility()).map((f) => {
          const [name, group] = [f.querySelector('legend'), f.querySelector('.seg-group')].map((e) => e.getBoundingClientRect());
          return { name: f.querySelector('legend').textContent, from: Math.round(group.left - name.left), beside: name.top < group.bottom && name.bottom > group.top, picked: f.querySelectorAll('input:checked').length, inside: group.right <= document.querySelector('#settings .acts .btn-go').getBoundingClientRect().right + 0.5 };
        }),
      );
      const what = `${width}px${full ? ', full' : ''}: ${JSON.stringify(rows)}`;
      assert.deepEqual(rows.map((r) => r.name), ['Show', 'Mode', 'Text', 'Font', 'Checks', ...(full ? ['Style'] : [])], what);
      assert.ok(rows.every((r) => r.picked === 1 && r.inside), what);
      // The names have a column of 96px, 64 on a phone, then 8px. On a phone a row too wide for one line puts its choices
      // under its name.
      assert.ok(rows.every((r) => (r.beside ? r.from === (width < 600 ? 72 : 104) : width < 600 && r.from === 0)), what);
      assert.equal(await frame.evaluate(() => document.activeElement.id), 'settings-h', 'the keyboard on its heading');
      await tab.keyboard.press('Enter');
      assert.deepEqual([await frame.locator('#settings').isVisible(), await at(frame)], [false, 'step-check'], 'Enter: on with the step');

      const marks = () => frame.evaluate(() => [...document.querySelectorAll('#map-list .disc')].map((d) => d.classList[1]));
      const answered = await marks();
      assert.ok(answered.length >= 2, `what was done is marked: ${answered}`);
      const over = frame.locator('#restart');
      await frame.locator('#settings-btn').click();
      await over.getByRole('button', { name: 'Start over' }).click();
      assert.equal(await over.innerText().then((t) => t.split('\n')[0]), 'Clear your answers and start again?');
      assert.equal(await frame.evaluate(() => document.activeElement.textContent), 'Keep my answers', 'the keyboard on the safe one');
      await tab.keyboard.press('Enter');
      assert.equal(await frame.evaluate(() => document.activeElement.textContent), 'Start over');
      assert.deepEqual([await at(frame), await marks()], ['step-check', answered], 'nothing cleared');
      // Asked, and left: it asks afresh the next time.
      await over.getByRole('button', { name: 'Start over' }).click();
      await frame.locator('#settings-done').click();
      await frame.locator('#settings-btn').click();
      assert.ok(await over.getByRole('button', { name: 'Start over' }).isVisible());
      await over.getByRole('button', { name: 'Start over' }).click();
      await over.getByRole('button', { name: 'Clear and start again' }).click();
      assert.deepEqual([await at(frame), await marks(), await frame.locator('#settings').isVisible()], ['step-goal', [], false], 'the lesson from its start, with nothing answered');
    });
  }
});

test('each setting’s name stays on one line with Larger text, in every font and style, on phones and in a panel', { timeout: 60000 }, async () => {
  for (const width of [320, 420, 620]) {
    await lessonIn({ width, height: 800, full: true }, async ({ frame }) => {
      await frame.locator('#settings-btn').click();
      await pick(frame, 'text', 'larger');
      for (const font of ['plain', 'wide', 'book']) {
        for (const style of STYLES) {
          await pick(frame, 'font', font);
          await pick(frame, 'style', style);
          const lines = await frame.evaluate(() =>
            [...document.querySelectorAll('#settings legend')].map((name) => {
              const words = document.createRange();
              words.selectNodeContents(name);
              return [name.textContent, new Set([...words.getClientRects()].map((r) => Math.round(r.top))).size];
            }),
          );
          assert.deepEqual([lines.length, lines.filter(([, n]) => n !== 1)], [6, []], `${width}px, ${font}, ${style}`);
        }
      }
    });
  }
});

// ---- Names and tooltips -----------------------------------------------------------------------------------------------
test('a name in a right-to-left script starts at the right, and one too long for its line loses its end, not its beginning: on the opening card, beside the numbers, in Contents, the head and the Next line', { timeout: 60000 }, async () => {
  const long = 'التقسيم حول المحور: العناصر الأصغر تذهب إلى يسار آخر عنصر في القائمة دائما، ثم يستقر المحور في مكانه';
  const { blocks } = results.quicksort.result.structuredContent.lesson;
  // In the page: how many of the names in these boxes are cut, and those whose first letters are out of their box.
  const names = (frame, boxes) =>
    frame.locator(boxes).evaluateAll((all) => {
      const shown = all.filter((e) => e.checkVisibility());
      const letters = (e) => {
        const texts = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
        while (texts.nextNode() && !/\p{L}/u.test(texts.currentNode.data));
        const first = document.createRange();
        first.setStart(texts.currentNode, 0);
        first.setEnd(texts.currentNode, 4);
        return first.getBoundingClientRect();
      };
      const out = (e) => letters(e).left < e.getBoundingClientRect().left - 1 || letters(e).right > e.getBoundingClientRect().right + 1;
      return { cut: shown.filter((e) => e.scrollWidth > e.clientWidth).length, lost: shown.filter(out).map((e) => e.textContent.slice(0, 20)) };
    });
  for (const [width, ...lists] of [[1280, '#chips .t'], [717, '#chips .t', '#next b'], [620, '#chips .t', '#next b', '#title'], [420, '#map-list .t', '#next b', '#title']]) {
    await lessonIn({ width, height: 700, full: true, lesson: { topic: long, blocks: blocks.map((b) => ({ ...b, title: long })) } }, async ({ frame }) => {
      const opening = await now(frame).locator('.plan .t').evaluateAll((all) => all.map((e) => [getComputedStyle(e).direction, e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight]));
      assert.deepEqual(opening, blocks.map(() => ['rtl', true]), `whole on the opening card at ${width}px`);
      await press(frame);
      for (const boxes of lists) {
        if (boxes.endsWith('.t')) await frame.locator(opener(width)).click();
        await steady(frame);
        assert.deepEqual(await names(frame, boxes), { cut: boxes === '#chips .t' ? blocks.length : boxes === '#map-list .t' ? 0 : 1, lost: [] }, `${boxes} at ${width}px`);
        if (boxes.endsWith('.t')) await frame.locator(opener(width)).click();
      }
    });
  }
});

test('under the pointer each button in the head and beside the card says what it does, a “+N” too, and the lesson’s title, which its line may cut, says it whole, on a phone’s bar too', { timeout: 60000 }, async () => {
  const { topic } = results['python-basics'].result.structuredContent.lesson; // 57 characters
  for (const [width, view] of [[420, 'Back to the chat'], [620, 'Back to the chat'], [717, 'Expand'], [1280, 'Back to the chat']]) {
    await lessonIn({ width, height: 400, full: view !== 'Expand', touch: false, lesson: { topic, ...quicksortOf(20) } }, async ({ frame }) => {
      await press(frame);
      await steady(frame);
      const tips = await frame.locator('#title, #head button, #ol-box button').evaluateAll((all) =>
        Object.fromEntries(all.filter((e) => e.checkVisibility()).map((e) => {
          const r = e.getBoundingClientRect();
          return [e.id || e.dataset.step, document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).closest('[title]')?.title ?? ''];
        })),
      );
      const what = `${width}px: ${JSON.stringify(tips)}`;
      assert.deepEqual([tips.title, tips['full-btn'], tips['settings-btn']], [topic, view, 'Settings'], what);
      if (width >= 600) assert.match(tips['more-down'], /^\d+ more /, what);
      assert.ok(Object.values(tips).every(Boolean), what);
    });
  }
});

// ---- Sizes ------------------------------------------------------------------------------------------------------------
test('the head, the rail, its names, Contents and the track have the system’s sizes, with a mouse and by touch', { timeout: 120000 }, async () => {
  // In the page: the sizes and distances the system gives, by name, in pixels.
  const sizes = (frame) =>
    frame.evaluate(() => {
      const box = (e) => (e?.checkVisibility() ? e.getBoundingClientRect() : null);
      const $ = (sel, from = document) => box(from.querySelector(sel));
      const words = (e) => {
        const range = document.createRange();
        range.selectNodeContents(e);
        return range.getBoundingClientRect();
      };
      const round = (v) => Math.round(v * 2) / 2;
      const middle = (r) => r.left + r.width / 2;
      const type = (e) => {
        const s = getComputedStyle(e);
        return [s.fontSize, s.lineHeight, s.fontWeight].map(parseFloat).join('/');
      };
      const tools = [...document.querySelectorAll('#bar > button')].map(box);
      const out = { title: type(document.getElementById('title')), tools: tools.slice(1).map((t) => `${round(t.width)}x${round(t.height)}`), ask: round(tools[0].height), apart: tools.slice(1).map((t, k) => round(t.left - tools[k].right)), icon: round($('#settings-btn .ic').width) };
      const side = $('#ol-box');
      if (side) {
        const chips = [...document.querySelectorAll('#chips .chip')].filter((c) => box(c));
        const chip = chips.find((c) => c.getAttribute('aria-current') === 'step');
        const rule = getComputedStyle(chip, '::before');
        const numbers = chips.filter((c) => /^\d+$/.test(c.querySelector('.n').textContent)).map((c) => words(c.querySelector('.n')));
        const marks = chips.map((c) => $('.disc', c)).filter(Boolean);
        Object.assign(out, {
          side: round(side.width),
          row: [...new Set(chips.map((c) => round(box(c).height)))],
          number: [...new Set(numbers.map((n) => round(middle(n) - side.left)))].sort(),
          toolOver: Math.abs(middle($('#map-btn .ic')) - side.left - 18) <= 0.5,
          mark: [...new Set(marks.map((m) => `${round(m.width)}, ${round(side.right - m.right)} from the end`))],
          rule: [parseFloat(rule.borderLeftWidth), round(box(chip).height - parseFloat(rule.top) - parseFloat(rule.bottom))],
          name: $('.t', chip) && [type(chip.querySelector('.t')), round($('.t', chip).left - side.left)],
        });
      }
      const slots = [...document.querySelectorAll('#seg-track > :not(.more)')].map(box).filter(Boolean);
      if (slots.length) Object.assign(out, { bar: round($('#segs').height), slots: [...new Set(slots.map((s) => round(s.height)))].sort((a, b) => a - b), gap: [...new Set(slots.slice(1).map((s, k) => round(s.left - slots[k].right)))] });
      const list = $('#map-list');
      if (list) {
        const rows = [...document.querySelectorAll('#map-list .map-row')];
        const r = rows.find((row) => row.querySelector('.disc') && row.querySelector('.s'));
        Object.assign(out, { contents: [round($('.t', r).left - box(r).left), round(box(r).right - $('.disc', r).right), round($('.disc', r).width), type(r.querySelector('.t')), type(r.querySelector('.s'))], least: Math.min(...rows.map((row) => round(box(row).height))) });
      }
      return out;
    });
  for (const touch of [false, true]) {
    const tap = touch ? 44 : 36;
    await lessonIn({ width: 717, touch }, async ({ tab, frame }) => {
      await goTo(frame, 'run');
      const head = { title: '14/20/600', tools: [`${tap}x${tap}`, `${tap}x${tap}`], ask: tap, apart: [4, 4], icon: 20 };
      assert.deepEqual(await sizes(frame), { ...head, side: 48, row: [44], number: [18], toolOver: true, mark: ['20, 0 from the end'], rule: [3, 28], name: null });
      await frame.locator('#map-btn').click();
      const named = await sizes(frame);
      assert.deepEqual([named.side, named.row, named.number, named.toolOver, named.mark, named.rule, named.name], [352, [44], [18], true, ['20, 304 from the end'], [3, 28], ['14/20/600', 56]], 'the names out');
      await frame.locator('#map-btn').click();
      await setWidth(tab, frame, 1280);
      assert.deepEqual(await sizes(frame), { ...head, side: 48, row: [44], number: [18], toolOver: true, mark: ['20, 0 from the end'], rule: [3, 28], name: null }, 'the widest');
      await setWidth(tab, frame, 390);
      const { bar, slots, gap, tools } = await sizes(frame);
      assert.deepEqual([bar, slots, gap, tools], [44, [8, 16], [4], ['44x44', '44x44']], 'a phone’s bar');
      await frame.locator('#segs').click();
      const { contents, least } = await sizes(frame);
      assert.deepEqual([contents, least >= tap], [[48, 12, 24, '17/26/400', '14/20/400'], true]);
    });
  }
});

// ---- Marks without colour ---------------------------------------------------------------------------------------------
// What is drawn in parts of a picture that is this many pixels of the page wide: each part (left, top, width, height) as
// the luminance of its pixels, 0 to 1, row by row. (One blank page reads them all.)
let blank = null;
async function drawn(png, wide, parts) {
  blank ??= await browser.newPage();
  return blank.evaluate(
    async ([src, wide, parts]) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const by = img.width / wide;
      const pen = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d', { willReadFrequently: true });
      pen.drawImage(img, 0, 0);
      const lum = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      return parts.map((part) => {
        const { data } = pen.getImageData(...part.map((v) => Math.round(v * by)));
        return Array.from({ length: data.length / 4 }, (_, k) => 0.2126 * lum(data[4 * k]) + 0.7152 * lum(data[4 * k + 1]) + 0.0722 * lum(data[4 * k + 2]));
      });
    },
    [`data:image/png;base64,${png.toString('base64')}`, wide, parts],
  );
}
// The contrast between the lightest and the darkest of them, and the share of the pixels of two that differ by a fifth of
// the way from black to white, as the eye counts it. Between two discs of the same grey it is 6% or more with another sign
// in each, and nothing with the same one, at one pixel to a point and at two: they tell apart from half of that (APART).
const contrast = (part) => (Math.max(...part) + 0.05) / (Math.min(...part) + 0.05);
const unlike = (a, b) => a.filter((v, k) => Math.abs(v ** (1 / 2.2) - b[k] ** (1 / 2.2)) > 0.2).length / a.length;
const APART = 0.03;

test('keys-12: in greys and in forced colours the rail, its names, Contents and the track tell right, missed, not sure, done and not tried apart, and the step they are on', { timeout: 180000 }, async (t) => {
  const looks = new Map(); // for SHOTS: each list in greys and in forced colours, on dark and on light
  // Each list: the frame's width, its rows, how wide their marks are, and where it is in the frame.
  for (const [width, list, size, clip] of [
    [590, '#seg-track > :not(.more)', 16, { x: 0, y: 0, width: 420, height: 76 }],
    [717, '#chips .chip', 20, { x: 0, y: 60, width: 420, height: 500 }],
    [1280, '#chips .chip', 20, { x: 120, y: 76, width: 420, height: 730 }],
    [590, '#map-list .map-row', 24, { x: 0, y: 68, width: 590, height: 832 }],
  ]) {
    for (const theme of ['dark', 'light']) {
      await lessonIn({ width, full: true, theme, touch: false, lesson: quicksortOf(10) }, async (host) => {
        const { tab, frame } = host;
        await answered(host);
        if (list.startsWith('#map-list')) await frame.locator('#segs').click();
        if (width === 1280) await frame.locator('#map-btn').click(); // the names out
        await steady(frame);
        await tab.mouse.move(0, 0);
        // Where each row has its mark (a slot of the track is one), and the rule of the step they are on.
        const { marks, rules, here } = await frame.evaluate(([list, size]) => {
          const box = (e) => e.getBoundingClientRect();
          const rows = [...document.querySelectorAll(list)].filter((e) => e.getClientRects().length);
          const model = rows.find((row) => row.querySelector('.disc'));
          const at = model && box(model.querySelector('.disc'));
          return {
            marks: rows.map((row) => (at ? [box(row).left + at.left - box(model).left, box(row).top + at.top - box(model).top, size, size] : [box(row).left + (box(row).width - size) / 2, box(row).top + (box(row).height - size) / 2, size, size])),
            rules: rows.map((row) => [box(row).left, box(row).top + box(row).height / 2 - 6, 6, 12]),
            here: rows.findIndex((row) => row.matches('[aria-current="step"], .now')),
          };
        }, [list, size]);
        assert.equal(here, 9, 'on step 9');
        assert.ok(marks.length >= 12, `every row shows: ${marks.length}`);
        for (const forcedColors of ['none', 'active']) {
          await tab.emulateMedia({ forcedColors, colorScheme: theme });
          await tab.evaluate((greys) => (document.documentElement.style.filter = greys ? 'grayscale(1)' : 'none'), forcedColors === 'none');
          await steady(frame);
          const look = `${forcedColors === 'active' ? 'forced colours' : 'greys'}, ${theme}`;
          const what = `${list} at ${width}px, ${look}`;
          const parts = await drawn(await tab.screenshot(), await tab.evaluate(() => innerWidth), [...marks, ...rules]);
          if (SHOTS) looks.set(look, [...(looks.get(look) ?? []), { name: look, png: await tab.screenshot({ clip }) }]);
          const mark = (name) => parts[RESULTS[name]];
          const names = Object.keys(RESULTS);
          const least = Math.min(...names.flatMap((a, i) => names.slice(i + 1).map((b) => unlike(mark(a), mark(b)))));
          t.diagnostic(`${what}: ${(100 * least).toFixed(0)}% of a mark differs at least`);
          for (const [i, a] of names.entries()) for (const b of names.slice(i + 1)) assert.ok(unlike(mark(a), mark(b)) >= APART, `${what}: ${a} and ${b} look alike (${(100 * unlike(mark(a), mark(b))).toFixed(1)}%)`);
          assert.ok(unlike(mark('done'), parts[4]) <= 0.01, `${what}: two steps done have the same mark`);
          for (const name of names) if (name !== 'none') assert.ok(contrast(mark(name)) >= 3, `${what}: ${name} stands out (${contrast(mark(name)).toFixed(2)}:1)`);
          if (list.startsWith('#seg')) {
            for (const name of names) assert.ok(unlike(mark(name), parts[here]) >= APART, `${what}: the step they are on and one ${name} look alike`);
            assert.ok(contrast(parts[here]) >= 4.5, `${what}: its number reads`);
          } else {
            // At its left edge the step they are on has a rule, or in the reader's own colours a ground, that no other has.
            const edge = (k) => parts[marks.length + k];
            const stands = contrast([...edge(here), ...edge(RESULTS.none)]);
            assert.ok(stands >= 3, `${what}: the step they are on stands out (${stands.toFixed(2)}:1)`);
            for (const k of Object.values(RESULTS)) assert.ok(contrast([...edge(k), ...edge(RESULTS.none)]) < 1.5, `${what}: no other row does`);
          }
        }
        await tab.emulateMedia({ forcedColors: 'none', colorScheme: null });
      });
    }
  }
  if (SHOTS) await saveSheet('d-frame-marks', [...looks.values()], 420);
});

test('keys-11, wide-7: Ask’s word reads, and each tool’s icon, at rest, under the pointer and while what it opened is open, in every style and mode', { timeout: 120000 }, async () => {
  const least = { '#ask-btn': 4.5, '#full-btn': 3, '#settings-btn': 3, '#map-btn': 3 };
  for (const theme of ['dark', 'light']) {
    await lessonIn({ width: 1280, full: true, theme }, async ({ tab, frame }) => {
      await press(frame);
      const inside = {};
      for (const id of Object.keys(least)) {
        const box = await frame.locator(id).boundingBox();
        inside[id] = [box.x + 6, box.y + 6, box.width - 12, box.height - 12];
      }
      for (const style of STYLES) {
        for (const mode of ['auto', 'paper', 'dark']) {
          await pick(frame, 'style', style);
          await pick(frame, 'look', mode);
          const what = `${style}, ${mode} in a ${theme} chat`;
          // The ground and the ink inside a button's edge, on the chat's own colour. Claude's other grounds for the mode are
          // the base's to check, role by role.
          const reads = async (state, ids) => {
            const png = await tab.screenshot({ clip: { x: 0, y: 0, width: 1280, height: 130 } });
            for (const [k, part] of (await drawn(png, 1280, ids.map((id) => inside[id]))).entries()) assert.ok(contrast(part) >= least[ids[k]], `${what}: ${ids[k]} ${state} at ${contrast(part).toFixed(2)}:1`);
          };
          await tab.mouse.move(0, 0);
          await reads('at rest', Object.keys(least));
          for (const id of Object.keys(least)) {
            await frame.locator(id).hover();
            await reads('under the pointer', [id]);
          }
          for (const id of ['#ask-btn', '#settings-btn']) {
            await frame.locator(id).click();
            await tab.mouse.move(0, 0);
            await reads('open', [id]);
            await frame.locator(id).click();
          }
          await tab.mouse.move(0, 0);
          const { low } = await lowContrast(frame, '#bar', mode === 'auto' ? CHATS[theme] : [mode === 'dark' ? '#181818' : '#FFFFFF']);
          assert.deepEqual(low, [], what);
        }
      }
    });
  }
});

// ---- The rest of the walk's problems ------------------------------------------------------------------------------------
test('panel-4: in a panel 700px tall Start is in view on the opening card, with a tall photo and a wide one, from 320 to 700px', { timeout: 120000 }, async () => {
  for (const photo of ['portrait', 'landscape']) {
    for (const width of [320, 400, 480, 560, 620, 700]) {
      await lessonIn({ width, height: 700, full: true, photo }, async ({ frame }) => {
        const is = await mainInView(frame);
        assert.ok(/^Start/.test(is.main) && is.free && is.over >= 16 && is.y === 0, `${photo} at ${width}px: ${JSON.stringify(is)}`);
      });
    }
  }
});

test('chat-5: on the opening card the list of steps starts under the line that says how many there are, beside a tall photo or a wide one', { timeout: 120000 }, async () => {
  for (const photo of ['portrait', 'landscape']) {
    for (const width of [620, 717, 800]) {
      await lessonIn({ width, photo }, async ({ frame }) => {
        const gap = await now(frame).locator('.plan').evaluate((list) => list.getBoundingClientRect().top - list.previousElementSibling.getBoundingClientRect().bottom);
        assert.ok(gap >= 0 && gap <= 16, `${photo} at ${width}px: ${gap}px under the line`);
      });
    }
  }
});

test('wide-2: starting the lesson, and bringing out the names of the steps, move neither the title, the card nor the button that does it, from 600 to 1920px', { timeout: 120000 }, async () => {
  for (const width of [600, 1050, 1164, 1280, 1440, 1920]) {
    // The title is 57 characters long.
    await lessonIn({ width, height: 800, full: true, example: 'python-basics' }, async ({ tab, frame }) => {
      const first = await places(frame);
      const tool = await frame.locator('#map-btn').boundingBox();
      const pressTool = () => tab.mouse.click(tool.x + tool.width / 2, tool.y + tool.height / 2); // where it was to begin with
      const keeps = async (what) => {
        const is = await places(frame);
        for (const part of ['title', 'card', 'tool']) assert.ok(first[part].every((v, i) => Math.abs(v - is[part][i]) <= 1), `${width}px, ${what}: ${part} from ${first[part]} to ${is[part]}`);
        return frame.evaluate(() => document.getElementById('nb').dataset.outline);
      };
      await press(frame);
      assert.equal(await keeps('started'), 'strip');
      for (const mode of ['over', 'strip', 'over', 'strip']) {
        await pressTool();
        assert.equal(await keeps(mode), mode, `${width}px: pressed where it was`);
      }
    });
  }
});

test('wide-4: a summary takes one line beside the numbers, however long, with the whole of it in the tooltip: ten rows or more show at 1280 by 800', { timeout: 60000 }, async () => {
  const { blocks } = results['python-basics'].result.structuredContent.lesson;
  const long = 'Say what each index gives, and what a slice leaves out, in lists of any length.'; // 80 characters or so: what teach asks for
  assert.ok(long.length >= 76 && long.length <= 80);
  await lessonIn({ width: 1280, height: 800, full: true, example: 'python-basics', lesson: { blocks: blocks.map((b) => ({ ...b, summary: long })) } }, async ({ frame }) => {
    await press(frame);
    await frame.locator('#map-btn').click();
    const rows = await frame.evaluate(() =>
      [...document.querySelectorAll('#chips .chip')].filter((c) => c.checkVisibility()).map((c) => {
        const s = c.querySelector('.s');
        return { tall: c.offsetHeight, line: s.offsetHeight, cut: s.scrollWidth > s.clientWidth, whole: c.title.includes(s.textContent) };
      }),
    );
    assert.ok(rows.length >= 10, `${rows.length} rows show`);
    assert.ok(rows.every((r) => r.tall === 44 && r.line === 20 && (r.whole || !r.cut)), JSON.stringify(rows));
    assert.ok(rows.slice(1, -1).every((r) => r.cut), 'each ends in "…"');
  });
});

// In the page: the words of the lists' names that are broken over two lines, but for one longer than a line, the names or
// words for how a step went that are cut short, and the names with something beside them or little room in their row.
const squeezed = (frame) =>
  frame.evaluate(() => {
    const off = [];
    for (const row of [...document.querySelectorAll('#map-list .map-row, .plan .btn-row')].filter((r) => r.checkVisibility())) {
      const [t, o] = [row.querySelector('.t'), row.querySelector('.o')];
      const texts = document.createTreeWalker(t, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        for (const { 0: word, index } of texts.currentNode.data.matchAll(/[^\s-]+-?/g)) {
          const range = document.createRange();
          range.setStart(texts.currentNode, index);
          range.setEnd(texts.currentNode, index + word.length);
          const rects = [...range.getClientRects()];
          if (new Set(rects.map((r) => Math.round(r.top))).size > 1 && rects.reduce((sum, r) => sum + r.width, 0) <= t.clientWidth) off.push(`"${word}" is broken`);
        }
      }
      for (const part of [t, o]) if (part && part.scrollWidth > part.clientWidth + 1) off.push(`"${part.textContent}" is cut`);
      if (o && o.getBoundingClientRect().top < t.getBoundingClientRect().bottom - 1) off.push(`"${o.textContent}" is beside its name`);
      if (t.clientWidth < 0.6 * row.clientWidth) off.push(`"${t.textContent}" has ${t.clientWidth}px of ${row.clientWidth}`);
    }
    return off;
  });

test('keys-5, phone-10: in a phone’s Contents and in a narrow panel’s, and in the opening card’s list, a name has the row to itself, and no word of it is broken, with Larger text at 310px too', { timeout: 120000 }, async () => {
  for (const example of ['quicksort', 'balisong-y2k', 'python-basics']) {
    await lessonIn({ width: 390, height: 800, full: true, example }, async ({ tab, frame }) => {
      // Every step opened, so each row has a word for how it went.
      for (const { id } of results[example].result.structuredContent.lesson.blocks) await goTo(frame, id);
      for (const [width, text] of [[390, 'normal'], [360, 'larger'], [320, 'larger'], [310, 'larger']]) {
        await pick(frame, 'text', text);
        await setWidth(tab, frame, width);
        await frame.locator('#segs').click();
        const words = await frame.locator('#map-list .o').count();
        assert.ok(words >= 3, `${words} rows say how they went`);
        assert.deepEqual(await squeezed(frame), [], `${example}, ${width}px, ${text}`);
        assert.equal(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        await frame.locator('#map-list [data-step="goal"]').click();
        assert.ok((await now(frame).locator('.plan .btn-row').count()) >= 5);
        assert.deepEqual(await squeezed(frame), [], `${example}, ${width}px, ${text}, the opening card`);
      }
    });
  }
});

test('phone-7: on a phone everything to press in the head, Contents, Settings and the foot is 44px or more each way, from 320 to 430px', { timeout: 60000 }, async () => {
  await lessonIn({ width: 390 }, async ({ tab, frame }) => {
    await press(frame);
    const small = () =>
      frame.evaluate(() =>
        [...document.querySelectorAll('#head button, .panel :is(button, summary, .seg), .acts button, .next')].filter((e) => e.checkVisibility()).map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width < 43.5 || r.height < 43.5).map(([e, r]) => `${e.id || e.textContent.trim()} ${Math.round(r.width)}x${Math.round(r.height)}`),
      );
    for (const width of [320, 360, 390, 430]) {
      await setWidth(tab, frame, width);
      assert.deepEqual(await small(), [], `${width}px, a step`);
      await frame.locator('#segs').click();
      assert.deepEqual(await small(), [], `${width}px, Contents`);
      await frame.locator('#settings-btn').click();
      await frame.locator('#restart button').first().click();
      if (!(await frame.locator('#about').getAttribute('open'))) await frame.locator('#about summary').click();
      assert.deepEqual(await small(), [], `${width}px, Settings`);
      await frame.locator('#settings-done').click();
    }
  });
});

test('phone-9: a lesson of 26 steps keeps the track’s marks at their size on a phone, and counts the ones with no room', { timeout: 60000 }, async () => {
  await lessonIn({ width: 320, lesson: quicksortOf(24) }, async ({ tab, frame }) => {
    for (const id of ['idea', 'vs-3', 'practice-4']) {
      if (id !== 'idea') {
        await frame.locator('#segs').click();
        await frame.locator(`#map-list [data-step="${id}"]`).click();
      } else await press(frame);
      for (const width of [320, 390]) {
        await setWidth(tab, frame, width);
        const { steps } = await laid(frame);
        assert.deepEqual([steps.all, steps.together, steps.here, steps.ends[0] + steps.shown + steps.ends[1]], [26, true, true, 26], `${id} at ${width}px: ${JSON.stringify(steps)}`);
        assert.ok(steps.shown >= 4, `${steps.shown} show`);
        const sizes = await frame.evaluate(() => [...document.querySelectorAll('#seg-track > :not(.more)')].filter((s) => s.checkVisibility()).map((s) => [s.matches('.slot') ? 8 : 16, s.getBoundingClientRect()]).filter(([least, r]) => r.width < least || r.height < least).length);
        assert.equal(sizes, 0, 'none is squeezed');
      }
    }
  });
});
