// node --test page-tests/host-names.js
//
// Names that come to where they are needed. The steps' names come out of the rail over the lesson: for a mouse that stays
// on the numbers, for the keyboard, and by a press; each way they go again; and nothing under them moves. A 3D model's
// parts have their names in the picture, those of which something is said, and any other at a press. And in the widest card what goes with a
// drawing stands beside it. page-tests/host-outline.js has what the rows say, test/rignames.test.js where a name goes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, openHost, until, now, press, at, goTo, toStep, setWidth, steady, claude, show, quicksortOf, blockOf } from './harness.js';

useHost(['quicksort', 'balisong-y2k']);

const CAPS = { updateModelContext: { text: {} }, message: { text: {} } };
// A lesson in Claude's chat, or filling a window this tall (its side panel, or full screen), on the first step.
async function lessonIn({ width = 717, height = null, touch = false, example = 'quicksort', lesson, media }, use) {
  const context = { ...claude('dark'), displayMode: height ? 'fullscreen' : 'inline', availableDisplayModes: ['inline', 'fullscreen'], ...(touch ? { platform: 'mobile', deviceCapabilities: { touch: true, hover: false } } : {}) };
  const host = await openHost(CAPS, context, { width, touch });
  const { tab, frame, seen } = host;
  tab.setDefaultTimeout(10000);
  try {
    await tab.setViewportSize({ width: Math.max(width, 800), height: height ?? 900 });
    if (height) {
      host.setContext({});
      await until(() => frame.evaluate(() => innerHeight), (h) => h === height, 'the frame to fill the window');
    }
    if (media) {
      await tab.route(/upload\.wikimedia\.org/, (route) => route.fulfill({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#7a9bb8"/></svg>` }));
      results.photos = { ...results[example], result: { ...results[example].result, structuredContent: { ...results[example].result.structuredContent, media } } };
    }
    await show(host, { example: media ? 'photos' : example, lesson });
    await press(frame);
    await steady(frame);
    await use(host);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
}
const isOut = (frame) => frame.evaluate(() => document.getElementById('nb').dataset.outline === 'over');
// What the names lie over, and the numbers they belong to: where each is.
const under = async (frame) => {
  await steady(frame);
  return frame.evaluate(() => {
    const place = (e) => (e.getClientRects().length ? [e.getBoundingClientRect().left, e.getBoundingClientRect().top, e.getBoundingClientRect().width, e.getBoundingClientRect().height].map(Math.round) : null);
    const [card, title, settings] = ['.step[data-state="now"] .cell', '#title', '#settings-btn'].map((part) => place(document.querySelector(part)));
    return { card, title, settings, frame: innerHeight, page: document.documentElement.scrollHeight, numbers: [...document.querySelectorAll('#chips .n')].map(place).map((r) => r?.slice(0, 2) ?? null) };
  });
};
const middle = async (part) => {
  const r = await part.boundingBox();
  return [r.x + r.width / 2, r.y + r.height / 2];
};
const chip = (frame, k) => frame.locator('#chips .chip').nth(k);
// Keeps every change of the names, out or away, from here on.
const watch = (frame) =>
  frame.evaluate(() => {
    window.changes = [];
    new MutationObserver(() => {
      const is = document.getElementById('nb').dataset.outline;
      if (is !== (window.changes.at(-1) ?? 'strip')) window.changes.push(is);
    }).observe(document.getElementById('nb'), { attributeFilter: ['data-outline'] });
  });
const changes = (frame) => frame.evaluate(() => window.changes);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

test('the names come out for a mouse that stays on the numbers, not for one that passes over them, and go once it has left them for a little, with nothing under them moved', { timeout: 120000 }, async () => {
  for (const [n, size] of [[7, {}], [20, {}], [20, { width: 620, height: 480 }], [20, { width: 1280, height: 800 }]]) {
    await lessonIn({ ...size, lesson: quicksortOf(n) }, async ({ tab, frame }) => {
      const what = `${n} steps, ${size.width ?? 717}px`;
      const was = await under(frame);
      await watch(frame);
      const [x, y] = await middle(chip(frame, 1));
      const beside = [x + 420, y];
      // Across the rail and off it at once.
      await tab.mouse.move(x, y);
      await tab.mouse.move(...beside);
      await wait(500);
      assert.deepEqual(await changes(frame), [], `${what}: passing by`);
      await tab.mouse.move(x, y);
      await until(() => isOut(frame), Boolean, `${what}: the names, for a mouse that stays`);
      assert.deepEqual(await under(frame), was, `${what}: nothing moved`);
      // On over a name, off it and back within a moment: they stay. Off it for longer: they go.
      await tab.mouse.move(x + 150, y + 30);
      await tab.mouse.move(...beside);
      await tab.mouse.move(x + 150, y);
      await wait(600);
      assert.deepEqual(await changes(frame), ['over'], `${what}: out all the while`);
      await tab.mouse.move(...beside);
      await until(() => isOut(frame), (out) => !out, `${what}: away once the mouse has left`);
      assert.deepEqual(await under(frame), was, `${what}: as before`);
    });
  }
});

test('the names go at a press on a step, which opens; at one beside them; by Esc; and by their button; put away under the mouse they stay away until it comes back', { timeout: 60000 }, async () => {
  await lessonIn({}, async ({ tab, frame }) => {
    const { blocks } = results.quicksort.result.structuredContent.lesson;
    const byMouse = async () => {
      await tab.mouse.move(700, 5);
      await tab.mouse.move(...(await middle(chip(frame, 2))));
      await until(() => isOut(frame), Boolean, 'the names');
    };
    await byMouse();
    const [x, y] = await middle(chip(frame, 3).locator('.t'));
    await tab.mouse.click(x, y);
    assert.deepEqual([await at(frame), await isOut(frame)], [`step-${blocks[2].id}`, false], 'a press on a name opens its step');
    // The mouse is on the rail or beside it still: the card and the frame have changed under it, and it has not moved.
    await steady(frame);
    await wait(500);
    assert.equal(await isOut(frame), false, 'and they stay away');

    await byMouse();
    const card = await now(frame).locator('.cell').boundingBox();
    await tab.mouse.click(card.x + card.width - 20, card.y + 10);
    assert.deepEqual([await at(frame), await isOut(frame)], [`step-${blocks[2].id}`, false], 'a press on the card beside them');
    await byMouse();
    await tab.keyboard.press('Escape');
    assert.equal(await isOut(frame), false, 'Esc');
    await wait(500);
    assert.equal(await isOut(frame), false, 'with the mouse on the numbers still');

    // Their button, with the mouse on it for as long as it takes to press: one press, and they are out.
    await tab.mouse.move(700, 5);
    await tab.mouse.move(...(await middle(frame.locator('#map-btn'))));
    await wait(500);
    assert.equal(await isOut(frame), false, 'the button waits for a press');
    for (const out of [true, false, true, false]) {
      await frame.locator('#map-btn').click();
      assert.deepEqual([await isOut(frame), await frame.locator('#map-btn').getAttribute('aria-expanded')], [out, String(out)]);
    }
  });
});

test('a mouse left resting where a number was pressed does not bring the names out as the rail goes from under it and comes back', { timeout: 60000 }, async () => {
  await lessonIn({ width: 620 }, async ({ tab, frame }) => {
    await tab.mouse.click(...(await middle(chip(frame, 2))));
    await watch(frame);
    for (const width of [480, 620, 480, 700]) {
      await setWidth(tab, frame, width);
      await steady(frame);
      await wait(400);
    }
    assert.ok(!(await changes(frame)).includes('over'), String(await changes(frame)));
    // It is the mouse’s own move that does.
    const [x, y] = await middle(chip(frame, 2));
    await tab.mouse.move(700, 5);
    await tab.mouse.move(x, y);
    await until(() => isOut(frame), Boolean, 'the names, for a mouse that comes back');
  });
});

test('a mouse that rests while the chat is scrolled does not bring the names out, though the numbers come under it; its own next move does', { timeout: 60000 }, async () => {
  await lessonIn({ lesson: quicksortOf(20) }, async ({ tab, frame }) => {
    // Something over and under the lesson in the chat, to scroll by.
    await tab.evaluate(() => {
      const [before, after] = [0, 1].map(() => Object.assign(document.createElement('div'), { style: 'height: 700px' }));
      document.getElementById('f').before(before);
      document.getElementById('f').after(after);
    });
    await steady(frame);
    const [x] = await middle(chip(frame, 1));
    await tab.mouse.move(x, 300);
    await watch(frame);
    for (let k = 0; k < 8; k++) {
      await tab.mouse.wheel(0, 100);
      await wait(100);
    }
    const over = await frame.evaluate(() => { const r = document.getElementById('chips').getBoundingClientRect(); return [r.top, r.bottom]; });
    const top = (await tab.locator('#f').boundingBox()).y;
    assert.ok(top + over[0] < 300 && top + over[1] > 300, `the numbers are under the mouse: ${top} + ${over}`);
    await wait(600);
    assert.deepEqual(await changes(frame), [], 'the mouse has not moved');
    await tab.mouse.move(x + 1, 301);
    await until(() => isOut(frame), Boolean, 'the names, once it moves');
  });
});

test('typing puts away the names a mouse left on the numbers has brought out, and they do not come back under it', { timeout: 60000 }, async () => {
  await lessonIn({ width: 1280, height: 800 }, async ({ tab, frame }) => {
    await goTo(frame, 'recap');
    const box = now(frame).locator('textarea').first();
    await box.focus();
    await tab.mouse.move(700, 5);
    await tab.mouse.move(...(await middle(chip(frame, 2))));
    await until(() => isOut(frame), Boolean, 'the names');
    await tab.keyboard.type('It splits');
    assert.equal(await isOut(frame), false);
    await wait(500);
    assert.deepEqual([await isOut(frame), await box.inputValue()], [false, 'It splits']);
  });
});

test('with the list of Ask open and the names over it, one Esc puts the names away, and the next one the list', { timeout: 60000 }, async () => {
  await lessonIn({ width: 1280, height: 800 }, async ({ tab, frame }) => {
    const list = now(frame).locator('.ask-list');
    await frame.locator('#ask-btn').click();
    await until(() => list.isVisible(), Boolean, 'the list of Ask');
    await tab.mouse.move(...(await middle(chip(frame, 2))));
    await until(() => isOut(frame), Boolean, 'the names');
    await tab.keyboard.press('Escape');
    assert.deepEqual([await isOut(frame), await list.isVisible()], [false, true], 'the names first');
    await tab.keyboard.press('Escape');
    await until(() => list.isVisible(), (seen) => !seen, 'the list to close');
  });
});

test('the names are out while the keyboard is on a step, and go as it goes on; by touch a number opens its step at once, and the button brings the names out', { timeout: 60000 }, async () => {
  await lessonIn({}, async ({ tab, frame }) => {
    const was = await under(frame);
    await frame.locator('#map-btn').focus();
    assert.equal(await isOut(frame), false, 'on their button, not yet');
    await tab.keyboard.press('Tab');
    assert.equal(await isOut(frame), true, 'on a step');
    await tab.keyboard.press('ArrowDown');
    assert.deepEqual(await under(frame), was);
    await tab.keyboard.press('Tab');
    assert.equal(await isOut(frame), false, 'on the card');
  });
  await lessonIn({ touch: true }, async ({ frame }) => {
    const { blocks } = results.quicksort.result.structuredContent.lesson;
    await watch(frame);
    await chip(frame, 3).tap();
    assert.equal(await at(frame), `step-${blocks[2].id}`);
    await steady(frame);
    await wait(500);
    assert.deepEqual(await changes(frame), [], 'a tap on a number is that step, with no names in between');
    await frame.locator('#map-btn').tap();
    assert.equal(await isOut(frame), true);
    await chip(frame, 2).locator('.t').tap();
    assert.deepEqual([await at(frame), await isOut(frame)], [`step-${blocks[1].id}`, false]);
    await frame.locator('#map-btn').tap();
    const { width } = await now(frame).locator('.cell').boundingBox();
    await now(frame).locator('.cell').tap({ position: { x: width - 20, y: 10 } });
    assert.equal(await isOut(frame), false, 'a tap beside them');
  });
});

test('the names lie on one plain surface with one edge and one soft shadow, over the card, and no veil', { timeout: 60000 }, async () => {
  await lessonIn({ width: 1280, height: 800 }, async ({ frame }) => {
    await frame.locator('#map-btn').click();
    await steady(frame);
    const { sheet, others, on } = await frame.evaluate(() => {
      const box = document.getElementById('ol-box');
      const s = getComputedStyle(box, '::before');
      const boxed = [...box.querySelectorAll('*')].filter((e) => e.checkVisibility() && !e.matches('.disc, .disc *')).filter((e) => getComputedStyle(e).boxShadow !== 'none' || parseFloat(getComputedStyle(e).borderTopWidth) > 0);
      const r = box.getBoundingClientRect();
      const points = [...Array(20).keys()].map((k) => [r.left + 60 + (k % 5) * 60, r.top + 60 + Math.floor(k / 5) * 60]);
      return { sheet: { ground: s.backgroundColor, edge: s.borderTopWidth, shadow: s.boxShadow !== 'none' }, others: boxed.length, on: points.every(([x, y]) => box.contains(document.elementFromPoint(x, y))) };
    });
    assert.deepEqual([sheet.edge, sheet.shadow, others, on], ['1px', true, 0, true]);
    assert.match(sheet.ground, /^rgb\(/, 'nothing shows through it');
    // Beside them the card is as it was: no veil takes the press.
    const [x, y] = await middle(now(frame).locator('[data-primary]'));
    assert.ok(await now(frame).locator('[data-primary]').evaluate((b, [px, py]) => b.contains(document.elementFromPoint(px, py)), [x, y]));
  });
});

// ---- The wide card ----------------------------------------------------------------------------------------------------
const PLANT = { type: 'diagram', id: 'plant', title: 'A plant', summary: 'Its parts.', text: 'Water goes up from the root through the stem to the leaf. '.repeat(3).trim(), view: [100, 90], shapes: [{ id: 'leaf', kind: 'circle', at: [50, 20], r: 15 }, { id: 'stem', kind: 'rect', at: [50, 50], size: [6, 30] }, { id: 'root', kind: 'rect', at: [50, 75], size: [40, 12] }], labels: ['leaf', 'stem', 'root'].map((on) => ({ on, text: on })) };
const WIDE = { ...PLANT, id: 'row', title: 'The same in a wide view', view: [200, 60], shapes: PLANT.shapes.map((shape, k) => ({ ...shape, at: [20 + 70 * k, 20] })) };
const quiz = () => ({ type: 'quiz', id: 'name-them', title: 'Name them', sources: blockOf('quicksort', 'note').sources, questions: [{ kind: 'label', q: 'Name the parts of the plant.', diagram: 'plant', targets: ['leaf', 'stem', 'root'] }] });

test('the card is in the middle of the frame, up to 880px wide, with its lines of text no longer than they were; what goes with a drawing is beside it there, unless the drawing is a wide one, and under it in a narrower frame', { timeout: 120000 }, async () => {
  for (const [width, height, card, beside] of [[1280, 800, 880, true], [1920, 1000, 880, true], [1050, 800, 880, true], [1049, 800, 880, false], [717, null, null, false], [620, 900, null, false]]) {
    await lessonIn({ width, height, lesson: { blocks: [blockOf('quicksort', 'note'), PLANT, WIDE, quiz()] } }, async ({ frame }) => {
      const what = `${width}px`;
      const parts = (...names) => frame.evaluate((names) => names.map((name) => document.querySelector(`.step[data-state="now"] ${name}`).getBoundingClientRect().toJSON()), names);
      const [cell, text] = await parts('.cell', '.body p');
      // Where 880 does not fit: all there is beside the rail and the page's own edges (and room for a scrollbar).
      const room = (await frame.evaluate(() => document.getElementById('nb').getBoundingClientRect().width)) - 96;
      assert.equal(Math.round(cell.width), card ?? room, what);
      // The rail keeps its 48px, and 32 on either side of it, where the middle would leave less.
      if (width >= 1050) assert.ok(Math.abs(cell.left - Math.max((width - cell.width) / 2, 112)) <= 8, `${what}: in the middle, or as near to it as the rail lets it: ${cell.left} to ${cell.right}`);
      const measure = await frame.evaluate(() => {
        const probe = document.querySelector('.step[data-state="now"] .body p').cloneNode();
        probe.style.width = 'var(--ds-measure)';
        document.querySelector('.step[data-state="now"] .body').append(probe);
        const { width } = probe.getBoundingClientRect();
        probe.remove();
        return width;
      });
      assert.ok(text.width <= measure + 1, `${what}: lines of ${text.width}px, at most ${measure}`);
      const isBeside = ([a, b]) => b.left >= a.right && b.top < a.bottom;
      await toStep(frame, 2);
      const drawing = await parts('.figure svg', 'figcaption');
      assert.equal(isBeside(drawing), beside, `${what}: a drawing and its words: ${JSON.stringify(drawing)}`);
      await toStep(frame, 3);
      assert.equal(isBeside(await parts('.figure svg', 'figcaption')), false, `${what}: a wide drawing has the card's width`);
      await toStep(frame, 4);
      const [svg, picks, q] = await parts('.with-look svg', '.label-picks', '.q');
      assert.equal(isBeside([svg, picks]), beside, `${what}: a drawing and the lists to name its parts from: ${JSON.stringify([svg, picks])}`);
      assert.ok(q.bottom <= picks.top + 1 && (beside ? q.left >= svg.right : q.top >= svg.bottom), `${what}: the question over its lists`);
      if (beside) assert.ok(picks.bottom - svg.top <= height, 'all of it in one view');
    });
  }
});

test('at 1050px and up a note’s photo stands at the start of the card with the words beside it, and the line with its sources under them, or under both where the words are the longer; below that, over them', { timeout: 60000 }, async () => {
  const image = { file: 'Bridge.jpg', alt: 'A bridge' };
  const words = 'Every stone leans on the one next to it, down to the banks. ';
  const blocks = [1, 6].map((times) => ({ ...blockOf('quicksort', 'note'), id: `words-${times}`, title: `A bridge ${times}`, text: words.repeat(times).trim(), image }));
  const photo = { ...image, src: 'https://upload.wikimedia.org/x/Bridge.jpg', page: 'https://commons.wikimedia.org/wiki/File:Bridge.jpg', width: 1200, height: 800, author: 'Jane Doe', license: 'CC BY-SA 4.0', caption: 'No mortar' };
  const media = Object.fromEntries(blocks.map((b) => [`${b.id}:0`, photo]));
  for (const [width, height, beside] of [[1280, 800, true], [1050, 800, true], [717, null, false]]) {
    await lessonIn({ width, height, lesson: { blocks }, media }, async ({ frame }) => {
      for (const k of [1, 2]) {
        await toStep(frame, k);
        await steady(frame);
        const [figure, text, cites, acts] = await now(frame).evaluate((step) => ['.photo.figure', '.body > p', '.cites', '.acts'].map((part) => step.querySelector(part).getBoundingClientRect().toJSON()));
        const what = `${width}px, step ${k}: ${JSON.stringify({ figure, text, cites })}`;
        if (beside) assert.ok(text.left >= figure.right && Math.abs(text.top - figure.top) <= 1, what);
        else assert.ok(text.top >= figure.bottom, what);
        assert.ok(cites.top >= text.bottom && cites.height <= 21, `the sources on a line of their own: ${what}`);
        assert.ok(acts.top >= Math.max(figure.bottom, cites.bottom), `the buttons under all of it: ${what}`);
      }
    });
  }
});

// ---- The names in the 3D picture -----------------------------------------------------------------------------------------
// What the open card's 3D picture says of its parts: the names in it, where each is and the line it has, and the key's.
const said = (frame) =>
  now(frame).locator('.rig-stage').evaluate((stage) => {
    const s = stage.getBoundingClientRect();
    const names = [...stage.querySelectorAll('.rig-name')].filter((e) => getComputedStyle(e).visibility !== 'hidden').map((e) => {
      const r = e.getBoundingClientRect();
      return { name: e.textContent, x: r.left - s.left, y: r.top - s.top, right: r.right - s.left, bottom: r.bottom - s.top };
    });
    return { size: [s.width, s.height], names, key: [...document.querySelectorAll('.step[data-state="now"] .rig-key li')].filter((li) => li.checkVisibility() && !li.matches('.rig-also')).map((li) => li.textContent) };
  });
// None on another, and none out of the picture.
function apart({ size, names }, what) {
  for (const [i, a] of names.entries()) {
    assert.ok(a.x >= -1 && a.y >= -1 && a.right <= size[0] + 1 && a.bottom <= size[1] + 1, `${what}: ${a.name} is in the picture`);
    for (const b of names.slice(i + 1)) assert.ok(a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y, `${what}: ${a.name} and ${b.name} are on each other`);
  }
}
test('a 3D model’s parts have their names in the picture, as it plays and as it is turned, none on another, and there is no key to them', { timeout: 120000 }, async () => {
  for (const [width, height, touch] of [[1280, 800, false], [717, null, false], [390, null, true]]) {
    await lessonIn({ width, height, touch, example: 'balisong-y2k' }, async ({ tab, frame }) => {
      await goTo(frame, 'move');
      await steady(frame);
      const names = new Set();
      const look = async (what) => {
        const is = await said(frame);
        apart(is, `${width}px, ${what}`);
        assert.deepEqual(is.key, [], `${width}px: the key says nothing again`);
        assert.ok(is.names.length <= 3, `${width}px, ${what}: three names at most: ${is.names.map((n) => n.name)}`);
        for (const { name } of is.names) names.add(name);
        return is;
      };
      const first = await look('as it opens');
      assert.ok(first.names.length >= 1);
      // Through the move by its bar, and round it by the arrows.
      const bar = now(frame).locator('input[type="range"]');
      for (let k = 1; k <= 20; k++) {
        await bar.evaluate((r, v) => { r.value = v; r.dispatchEvent(new Event('input')); }, k * 50);
        await look(`at ${k * 5}%`);
      }
      const still = await look('at its end');
      await now(frame).locator('.rig-canvas').focus();
      for (let k = 0; k < 14; k++) {
        await tab.keyboard.press(k % 3 ? 'ArrowRight' : 'ArrowUp');
        await look(`turned ${k + 1} times`);
      }
      assert.notDeepEqual((await said(frame)).names, still.names, 'the names go with the parts');
      assert.deepEqual([...names].sort(), ['Bite handle', 'Blade', 'Safe handle']);
      assert.equal(await now(frame).locator('.rig-names').getAttribute('aria-hidden'), 'true');
      assert.match(await now(frame).locator('.rig-canvas').getAttribute('aria-label'), /Safe handle.*Blade.*Bite handle/, 'a screen reader has them from the picture itself');
    });
  }
});

const rigLesson = (parts) => ({ blocks: [blockOf('quicksort', 'note'), { type: 'rig', id: 'model', title: 'The model', parts, keyframes: [{ t: 0, caption: 'Still.' }, { t: 2, caption: 'Turned.', turn: [0, 60, 0] }] }] });
test('in a model of many parts each line can be followed over other parts: the ground’s colour is on both sides of it, and a dot is on its own part', { timeout: 60000 }, async () => {
  const on = (parent, axis = 'z', at = [0, 0, 0]) => ({ parent, axis, at });
  const crane = [
    { id: 'tracks', shape: 'box', size: [2, 0.4, 1.4], offset: [0, 0.2, 0], tone: 'ink' },
    { id: 'turntable', shape: 'cylinder', size: [1, 0.2, 1], offset: [0, 0.5, 0], tone: 'metal', ...on('tracks', 'y') },
    { id: 'cab', shape: 'box', size: [0.8, 0.8, 0.9], offset: [0.4, 1, 0], tone: 'accent', ...on('turntable') },
    { id: 'counterweight', shape: 'box', size: [0.5, 0.6, 1], offset: [-0.8, 0.9, 0], tone: 'ink', ...on('turntable') },
    { id: 'boom', shape: 'box', size: [3, 0.2, 0.2], offset: [1.5, 0, 0], tone: 'accent', ...on('turntable', 'z', [0.4, 1.5, 0]) },
    { id: 'cable', shape: 'cylinder', size: [0.05, 1.4, 0.05], offset: [3, -0.7, 0], tone: 'metal', ...on('boom') },
    { id: 'load', shape: 'box', size: [0.7, 0.5, 0.7], offset: [3, -1.95, 0], tone: 'wood', ...on('boom') },
  ];
  const lesson = rigLesson(crane);
  lesson.blocks[1].keyframes[0].caption = 'The boom, the load and the turntable.';
  lesson.blocks[1].keyframes[1] = { t: 2, caption: 'Up and round.', joints: { boom: 30, turntable: 60 } };
  await lessonIn({ lesson }, async ({ frame }) => {
    await goTo(frame, 'model');
    await steady(frame);
    const { ground, lines } = await now(frame).locator('.rig-stage').evaluate((stage) => ({
      ground: getComputedStyle(stage).backgroundColor,
      lines: [...stage.querySelectorAll('.rig-lines > g')].filter((g) => g.style.display !== 'none').map((g) => {
        const [under, over, dot] = g.children;
        const from = over.getPointAtLength(0);
        return { same: under.getAttribute('d') === over.getAttribute('d'), under: getComputedStyle(under).stroke, over: getComputedStyle(over).stroke, wide: parseFloat(getComputedStyle(under).strokeWidth) - parseFloat(getComputedStyle(over).strokeWidth), dot: dot.getBBox().width, off: Math.hypot(from.x - dot.cx.baseVal.value, from.y - dot.cy.baseVal.value), fill: getComputedStyle(dot).fill };
      }),
    }));
    assert.equal(lines.length, 3, 'one for each part the caption speaks of');
    for (const l of lines) {
      assert.deepEqual([l.same, l.under, l.fill], [true, ground, l.over], JSON.stringify(l));
      assert.ok(l.wide >= 2 && l.dot >= 5 && l.off < 0.2, JSON.stringify(l));
    }
  });
});

test('a model of many parts names none that nothing is said of; a press on one says its name, the same for parts of one kind, and another press takes it away', { timeout: 60000 }, async () => {
  // Two layers of a cube of cubes: corners, edges and faces round a core, as many parts as a model may have, near enough.
  const cube = [{ id: 'core', shape: 'box', size: [0.98, 0.98, 0.98], tone: 'ink' }];
  const count = {};
  for (const x of [0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
    const kind = [null, 'face', 'edge', 'corner'][Math.abs(x) + Math.abs(y) + Math.abs(z)];
    if (!kind) continue;
    count[kind] = (count[kind] ?? 0) + 1;
    cube.push({ id: `${kind}-${count[kind]}`, parent: 'core', axis: 'y', at: [0, 0, 0], offset: [x, y, z], shape: 'box', size: [0.94, 0.94, 0.94], tone: { face: 'metal', edge: 'blue', corner: 'accent' }[kind] });
  }
  // Beads on a string, each with a long name of its own.
  const beads = Array.from({ length: 18 }, (_, k) => ({ id: `the-${['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'last'][k]}-bead-on-a-cord`, ...(k ? { parent: 'the-first-bead-on-a-cord', axis: 'y', at: [0, 0, 0], offset: [k * 0.2, 0, 0] } : {}), shape: 'sphere', size: [0.19, 0.19, 0.19] }));
  for (const [width, height] of [[1280, 800], [390, null]]) {
    const touch = width < 600;
    // Presses the picture all over, and gives every name that came: one at a time, beside its part and in the picture.
    const pressed = async (frame, what) => {
      await goTo(frame, 'model');
      await steady(frame);
      const nothing = await said(frame);
      assert.deepEqual([nothing.names, nothing.key], [[], []], `${what}: nothing is said of a part, so none has its name there`);
      const canvas = now(frame).locator('.rig-canvas');
      const { width: w, height: h } = await canvas.boundingBox();
      const names = new Set();
      for (let x = 0.08; x < 1; x += 0.07) for (let y = 0.2; y < 0.9; y += 0.15) {
        await canvas[touch ? 'tap' : 'click']({ position: { x: x * w, y: y * h } });
        const is = await said(frame);
        assert.ok(is.names.length <= 1, `${what}: ${JSON.stringify(is.names)}`);
        apart(is, what);
        for (const { name } of is.names) names.add(name);
      }
      return names;
    };
    await lessonIn({ width, height, touch, lesson: rigLesson(cube) }, async ({ frame }) => {
      assert.deepEqual([...(await pressed(frame, `the cube, ${width}px`))].sort(), ['Corner', 'Edge', 'Face'], 'nine corners have one name');
    });
    await lessonIn({ width, height, touch, lesson: rigLesson(beads) }, async ({ frame }) => {
      const names = await pressed(frame, `the beads, ${width}px`);
      assert.ok(names.size >= 3 && [...names].every((name) => /^The \S+ bead on a cord$/.test(name)), [...names].join());
      // The keyboard and a screen reader have all of them from the picture's own words.
      const label = await now(frame).locator('.rig-canvas').getAttribute('aria-label');
      for (const { id } of beads) assert.ok(label.toLowerCase().includes(id.replaceAll('-', ' ')), id);
    });
  }
});

test('a name reads on its own ground, 4.5 to 1, in the light look and in the dark one, and so does the one to look at first', { timeout: 60000 }, async () => {
  const parts = ['wood', 'blue', 'ink'].map((tone, k) => ({ id: tone, ...(k ? { parent: 'wood', axis: 'y', at: [0, 0, 0], offset: [0, 0, k === 1 ? 2.1 : -2.1] } : {}), shape: 'box', size: [2.6, 1.6, 2], tone }));
  await lessonIn({ width: 1280, height: 800, lesson: rigLesson(parts) }, async ({ frame }) => {
    await goTo(frame, 'model');
    await steady(frame);
    const grounds = new Set();
    for (const theme of ['light', 'dark']) {
      await frame.evaluate((name) => (document.documentElement.dataset.theme = name), theme);
      const tags = await now(frame).locator('.rig-name').evaluateAll((all) => all.filter((n) => n.style.visibility !== 'hidden').flatMap((n) => ['', 'first'].map((as) => {
        n.className = `rig-name ${as}`;
        const { color, backgroundColor } = getComputedStyle(n);
        return { as, color, backgroundColor };
      })));
      assert.equal(tags.length, 6);
      const light = (css) => css.match(/[\d.]+/g).slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, k) => sum + v * [0.2126, 0.7152, 0.0722][k], 0);
      for (const { as, color, backgroundColor } of tags) {
        assert.match(backgroundColor, /^rgb\(/, 'a ground one does not see through');
        const [hi, lo] = [light(color), light(backgroundColor)].sort((x, y) => y - x);
        assert.ok((hi + 0.05) / (lo + 0.05) >= 4.5, `${theme} ${as}: ${color} on ${backgroundColor}`);
        grounds.add(`${as}: ${backgroundColor}`);
      }
    }
    assert.equal(grounds.size, 3, `the first is the marker's yellow in both looks, the others the paper of each: ${[...grounds]}`);
  });
});

test('in a low window a press on “+N” turns a page: the next steps after those that showed, and with a press or two more the last', { timeout: 60000 }, async () => {
  const { lesson } = results.quicksort.result.structuredContent;
  const note = blockOf('quicksort', 'note');
  const blocks = Array.from({ length: lesson.blocks.length < 12 ? 12 : lesson.blocks.length }, (_, k) => ({ ...note, id: `n${k}`, title: `Note ${k + 1}` }));
  for (const [height, most] of [[600, 1], [420, 2]]) {
    await lessonIn({ width: 1280, height, lesson: { blocks } }, async ({ frame }) => {
      const shown = () => frame.evaluate(() => [...document.querySelectorAll('#chips > li')].flatMap((li, k) => (li.hidden ? [] : [k])));
      const total = await frame.locator('#chips > li').count();
      let last = await shown();
      let presses = 0;
      while (last.at(-1) < total - 1) {
        await frame.locator('#more-down').click();
        await steady(frame);
        const next = await shown();
        presses += 1;
        assert.ok(next.includes(last.at(-1) + 1), 'none is passed over');
        if (next.at(-1) < total - 1) assert.equal(next[0], last.at(-1) + 1, 'a whole page further');
        assert.equal(await frame.evaluate(() => [...document.querySelectorAll('#chips > li')].indexOf(document.activeElement.closest('li'))), last.at(-1) + 1, 'with the keyboard on the first of them');
        last = next;
      }
      assert.ok(presses <= most, `${height}px: ${presses} presses for ${total} steps`);
      await frame.locator('#more-up').click();
      await steady(frame);
      const back = await shown();
      assert.ok(back.includes(last[0] - 1) && back[0] < last[0], 'and back');
      if (back[0] > 0) assert.equal(back.at(-1), last[0] - 1, 'a whole page');
      if (process.env.SAY) console.log(`${height}px: ${presses} presses, ${total} steps, ${last.length} at the end`);
    });
  }
});
