// npm run test:host (with the other page-tests/host*.js files)
//
// The lesson fits where Claude shows it. Inline, the frame is as tall as the step, so it shrinks after a tall one; a
// step taller than the chat lets a view be says so at its top, with one button to full screen; the head offers full screen
// from the opening card on; the host's safe-area insets pad the page; on a phone the title takes no room from the step;
// inline settings leave out what does nothing there; and the head's buttons are big enough to tap.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, load, openHost, until, now, primary, press, opened, shoot, at, client, toQuestions, onward, hostColours, steady } from './harness.js';

useHost();

const FULL = { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'] };
// Claude's light look, as the host passes it: its colours, and a dark focus ring.
const LIGHT = {
  theme: 'light',
  styles: {
    variables: {
      '--color-background-primary': '#FFFFFF',
      '--color-background-secondary': '#F5F4ED',
      '--color-text-primary': '#141413',
      '--color-text-secondary': '#3D3D3A',
      '--color-border-primary': 'rgba(31, 30, 29, 0.4)',
      '--color-border-tertiary': 'rgba(31, 30, 29, 0.15)',
      '--color-ring-primary': 'rgba(20, 20, 19, 0.7)',
    },
  },
};

// The page as shown: the bottom of its last visible part, plus the column's padding below it.
const content = (frame) =>
  frame.evaluate(() => {
    const nb = document.getElementById('nb');
    const bottom = Math.max(...[...nb.children].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect().bottom));
    return Math.ceil(bottom + scrollY + parseFloat(getComputedStyle(nb).paddingBottom));
  });
// Waits until the height the page last asked the host for matches what it shows.
const fitted = (frame, seen) =>
  until(async () => ({ asked: seen.sizes.at(-1), shows: await content(frame) }), ({ asked, shows }) => Math.abs(asked - shows) <= 1, 'the page to ask for its height');
const frameHeight = async (tab) => (await tab.locator('#f').boundingBox()).height;
const teach = async (bridge, name) => {
  await bridge.sendToolInput({ arguments: results[name].args });
  await bridge.sendToolResult(results[name].result);
};

test('inline, the frame is as tall as the step: it shrinks after a tall step, and fullscreen still fills the frame', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } }, FULL);
  try {
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    await press(frame);
    assert.equal(await at(frame), 'step-run');
    const tall = await fitted(frame, seen);
    await onward(frame);
    assert.equal(await at(frame), 'step-check');
    const short = await fitted(frame, seen);
    assert.ok(short.asked < tall.asked - 200, `after the algorithm (${tall.asked}px) the page asks for less (${short.asked}px)`);
    await until(() => frameHeight(tab), (h) => Math.abs(h - short.asked) <= 1, 'the frame to shrink');
    await shoot(tab, frame, 'fit-shrink');

    // Fullscreen fills the frame; back in the chat, the frame fits the step again.
    await frame.locator('#full-btn').click();
    await until(() => seen.modes, (m) => m.length === 1, 'the fullscreen request');
    await until(() => frameHeight(tab), (h) => h === tab.viewportSize().height, 'the frame to fill the tab');
    const full = await frame.evaluate(() => ({ view: innerHeight, page: document.documentElement.getBoundingClientRect().height, column: document.getElementById('nb').getBoundingClientRect().height }));
    assert.ok(full.column >= full.view && full.page >= full.view, `fullscreen fills the frame: ${JSON.stringify(full)}`);
    await frame.locator('#full-btn').click();
    await until(() => seen.modes, (m) => m.length === 2, 'the request to go back');
    // Until the page has heard it is back, it still asks for the full screen's height.
    await until(() => frame.evaluate(() => document.documentElement.dataset.display), (d) => d === 'inline', 'the page to hear it is back in the chat');
    const back = await fitted(frame, seen);
    assert.ok(Math.abs(back.asked - short.asked) <= 4, `back in the chat the page asks for the step again (${back.asked}px, was ${short.asked}px)`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a photo that does not load leaves no blank space: the steps take its room, and the frame shrinks to the card without it', { timeout: 120000 }, async () => {
  // The photo is beside the steps, and over them on a phone. How wide the steps are, and the card's body they are in.
  const room = (frame) => now(frame).evaluate((card) => ['.way', '.body'].map((part) => card.querySelector(part).getBoundingClientRect().width));
  for (const width of [760, 390]) {
    // The same card in a lesson with no photo: how tall it is then.
    const none = await openHost({ updateModelContext: { text: {} } }, FULL, { width });
    let plain;
    try {
      await teach(none.bridge, 'balisong-y2k');
      await opened(none.frame);
      plain = await fitted(none.frame, none.seen);
    } finally {
      await none.tab.close();
    }
    const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } }, FULL, { width });
    try {
      const { args, result } = results['balisong-y2k'];
      const media = { lesson: { file: 'Balisong trainer.jpg', src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Balisong_trainer.jpg/960px-Balisong_trainer.jpg', page: 'https://commons.wikimedia.org/wiki/File:Balisong_trainer.jpg', width: 960, height: 640, author: 'Jane Doe', license: 'CC BY-SA 4.0', alt: 'A closed balisong trainer' } };
      // The photo's request fails only once the page has asked for the card with the photo's room in it.
      let fail;
      const failing = new Promise((resolve) => (fail = resolve));
      await tab.route(/upload\.wikimedia\.org/, async (route) => {
        await failing;
        await route.abort();
      });
      await bridge.sendToolInput({ arguments: args });
      await bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, media } });
      await opened(frame);
      const photo = now(frame).locator('figure.photo');
      assert.ok(await photo.isVisible());
      const before = await fitted(frame, seen);
      const [beside, card] = await room(frame);
      assert.ok(width === 390 ? beside === card : beside < card - 200, `${width}px: the steps with the photo ${width === 390 ? 'over' : 'beside'} them: ${beside}px of ${card}px`);
      fail();
      await until(() => photo.isHidden(), Boolean, 'the photo to hide itself');
      const after = await fitted(frame, seen);
      const alone = await room(frame);
      assert.equal(alone[0], alone[1], `${width}px: the steps take the card's width: ${alone[0]}px`);
      assert.equal(after.asked, plain.asked, `${width}px: as tall as with no photo (it was ${before.asked}px)`);
      if (width === 390) assert.ok(after.asked < before.asked - 200, `the page asks for less once the photo is gone: ${before.asked}px, then ${after.asked}px`);
      await until(() => frameHeight(tab), (h) => Math.abs(h - after.asked) <= 1, 'the frame to shrink');
    } finally {
      await tab.close();
    }
  }
});

test('the head offers full screen where the host does, from the opening card on, by one button in one place', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } }, FULL);
  try {
    await teach(bridge, 'quicksort');
    await opened(frame);
    const full = frame.locator('#full-btn');
    assert.ok(await full.isVisible(), 'a full screen button on the opening card');
    assert.equal(await full.getAttribute('aria-label'), 'Expand');
    const place = await full.boundingBox();
    await shoot(tab, frame, 'fit-opening');
    await full.click();
    await until(() => seen.modes, (m) => m.length === 1, 'the fullscreen request');
    assert.equal(seen.modes[0], 'fullscreen');
    // The label follows once the page has the host's answer.
    await until(() => full.getAttribute('aria-label'), (l) => l === 'Back to the chat', 'the button to say how to go back');
    await full.click();
    await until(() => seen.modes, (m) => m.length === 2, 'the request to go back');
    assert.equal(seen.modes[1], 'inline');
    await until(() => full.getAttribute('aria-label'), (l) => l === 'Expand', 'the page to hear it is back in the chat');
    await press(frame);
    assert.equal(await frame.getByRole('button', { name: 'Expand' }).count(), 1, 'one full screen button on a step, too');
    assert.deepEqual(await full.boundingBox(), place, 'where it was on the opening card');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
  // A host without fullscreen: no button.
  const plain = await openHost({ updateModelContext: { text: {} } });
  try {
    await teach(plain.bridge, 'quicksort');
    await opened(plain.frame);
    assert.ok(await plain.frame.locator('#full-btn').isHidden());
  } finally {
    await plain.tab.close();
  }
});

test('inline, a step taller than the chat lets the view be says so at its top, with one button to full screen', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen, setContext } = await openHost({ updateModelContext: { text: {} } }, { ...FULL, containerDimensions: { maxHeight: 600 } });
  try {
    await teach(bridge, 'quicksort');
    await opened(frame);
    const room = frame.locator('#room');
    assert.ok(await room.isHidden(), 'the opening card fits');
    await press(frame);
    assert.ok(await room.isHidden(), 'the first step fits');
    const corner = () => frame.evaluate(() => document.querySelector('.step[data-state="now"] .cell').getBoundingClientRect().top + scrollY);
    const top = await corner();
    await press(frame);
    assert.equal(await at(frame), 'step-run');
    assert.ok(await room.isVisible(), 'the algorithm step is taller than 600px');
    assert.match(await room.textContent(), /^This step needs more room\./);
    assert.equal(await room.getByRole('button').textContent(), 'Expand');
    // At the top of the step: in its card, right under the heading, so the card starts where the others do.
    const where = await frame.evaluate(() => {
      const [heading, line, body] = ['.cell-h', '#room', '.body'].map((part) => document.querySelector(`.step[data-state="now"] .cell > ${part}`).getBoundingClientRect());
      return { heading: heading.bottom, line: [line.top, line.bottom], body: body.top };
    });
    assert.ok(where.line[0] >= where.heading && where.line[0] - where.heading <= 16 && where.line[1] <= where.body, JSON.stringify(where));
    assert.equal(await corner(), top, 'the card’s top is where it was on the step before');
    // The chat clips the frame at its cap.
    await until(() => frameHeight(tab), (h) => h === 600, 'the frame at the cap');
    await shoot(tab, frame, 'fit');

    // A step that fits has no line.
    await onward(frame);
    assert.equal(await at(frame), 'step-check');
    assert.ok(await room.isHidden(), 'the quiz step fits');

    // Larger text makes a step taller: with the cap just under its foot, the line comes with Larger and goes with Normal.
    // The settings, in the card's place while the size is picked, may be taller than the cap: the line is for the step, and
    // is there or not once they close.
    const bottom = () => frame.evaluate(() => Math.ceil(document.querySelector('.step[data-state="now"]').getBoundingClientRect().bottom + scrollY));
    const textSize = async (name) => {
      await frame.locator('#settings-btn').click();
      await frame.locator('#settings label.seg', { hasText: name }).click();
      assert.ok(await room.isHidden(), 'no line over the settings');
      await frame.locator('#settings-btn').click();
    };
    setContext({ containerDimensions: { maxHeight: 2000 } });
    await until(() => room.isHidden(), Boolean, 'no line under a tall cap');
    const cap = (await bottom()) + 10;
    setContext({ containerDimensions: { maxHeight: cap } });
    await until(() => frameHeight(tab), (h) => h === cap, 'the cap under the step');
    assert.ok(await room.isHidden(), 'the step fits under it');
    await textSize('Larger');
    await until(() => room.isVisible(), Boolean, 'the line once larger text makes the step taller');
    await textSize('Normal');
    await until(() => room.isHidden(), Boolean, 'no line at the normal size');

    // A step that grows past the cap gets the line then: the quiz, with the chat's cap just under its foot.
    assert.equal(await at(frame), 'step-check');
    const foot = await bottom();
    setContext({ containerDimensions: { maxHeight: foot + 10 } });
    await until(() => frameHeight(tab), (h) => h <= foot + 10, 'the new cap');
    assert.ok(await room.isHidden(), 'the quiz fits under the new cap');
    const q = results.quicksort.result.structuredContent.lesson.blocks.find((b) => b.type === 'quiz').questions[0];
    await now(frame).locator('.opt').nth(q.answer).click();
    await press(frame);
    await until(() => room.isVisible(), Boolean, 'the line, once the answer shows below the question');
    // A cap the step fits under takes the line away.
    setContext({ containerDimensions: { maxHeight: 2000 } });
    await until(() => room.isHidden(), Boolean, 'the line to go under a taller cap');

    // The line's button asks for full screen; there, no line.
    setContext({ containerDimensions: { maxHeight: 600 } });
    await frame.locator('.chip').nth(2).click();
    assert.equal(await at(frame), 'step-run');
    await until(() => room.isVisible(), Boolean, 'the line on the algorithm step');
    await room.getByRole('button', { name: 'Expand' }).click();
    await until(() => seen.modes, (m) => m.length === 1, 'the fullscreen request');
    assert.equal(seen.modes[0], 'fullscreen');
    // The line goes once the page has the host's answer.
    await until(() => room.isHidden(), Boolean, 'no line in full screen');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('without a cap from the host, the algorithm, 3D and footage steps offer full screen at their top, and the rest do not', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } }, FULL);
  try {
    const shown = async () => ({ step: await at(frame), line: await frame.locator('#room').isVisible() });
    await teach(bridge, 'quicksort');
    await opened(frame);
    const quick = [];
    for (const next of [press, press, onward]) {
      await next(frame);
      quick.push(await shown());
    }
    assert.deepEqual(quick, [{ step: 'step-idea', line: false }, { step: 'step-run', line: true }, { step: 'step-check', line: false }]);
    await teach(bridge, 'balisong-y2k');
    await until(() => frame.locator('#title').textContent(), (t) => t === results['balisong-y2k'].args.lesson.topic, 'the second lesson');
    // Step to step by the outline's numbers: Next inside the how-to steps goes from one of its steps to the next.
    const balisong = [];
    await press(frame);
    balisong.push(await shown());
    for (let k = 0; k < 4; k++) {
      await onward(frame);
      balisong.push(await shown());
    }
    assert.deepEqual(balisong.map((s) => s.line), [false, false, true, false, true], JSON.stringify(balisong));
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test("the host's safe-area insets pad the page, and what stays in view stays inside them", { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen, setContext } = await openHost({ updateModelContext: { text: {} } }, { ...FULL, safeAreaInsets: { top: 20, right: 10, bottom: 40, left: 30 } });
  try {
    await teach(bridge, 'quicksort');
    await opened(frame);
    const pad = () => frame.evaluate(() => ['Top', 'Right', 'Bottom', 'Left'].map((side) => parseFloat(getComputedStyle(document.getElementById('nb'))[`padding${side}`])));
    await until(pad, (p) => p[0] === 16 + 20, 'the insets');
    assert.deepEqual(await pad(), [16 + 20, 16 + 10, 16 + 40, 16 + 30]);
    await fitted(frame, seen);
    await press(frame);
    // Which of the page's parts stay in view as it scrolls, and how far from the end of the view they stop.
    const stays = () =>
      frame.evaluate(() =>
        Object.fromEntries(Object.entries({ head: '#head', steps: '#ol-box', foot: '.step[data-state="now"] .acts' }).map(([name, part]) => {
          const s = getComputedStyle(document.querySelector(part));
          return [name, s.position === 'sticky' ? (name === 'foot' ? s.bottom : s.top) : null];
        })),
      );
    // In the chat, which scrolls the page itself, none does. Where the view has its own height, the steps down the side
    // stop 8px below the top inset, and so does a phone's bar; the card's foot, 16px over the bottom one.
    assert.deepEqual(await stays(), { head: null, steps: null, foot: null });
    setContext({ displayMode: 'fullscreen' });
    await until(() => frame.evaluate(() => document.documentElement.dataset.display), (d) => d === 'fullscreen', 'full screen');
    assert.deepEqual(await stays(), { head: null, steps: '28px', foot: '56px' });
    await tab.evaluate(() => (document.getElementById('f').style.width = '390px'));
    await until(() => frame.evaluate(() => innerWidth), (w) => w === 390, 'the phone width');
    const { head, foot } = await stays();
    assert.deepEqual([head, foot], ['28px', '56px'], "a phone's bar and the foot");
    setContext({ safeAreaInsets: { top: 0, right: 0, bottom: 0, left: 0 } });
    await until(pad, (p) => p[0] === 16, 'the insets to change');
    assert.deepEqual(await pad(), [16, 16, 16, 16]);
    const plain = await stays();
    assert.deepEqual([plain.head, plain.foot], ['8px', '16px']);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('on a phone the step gets the room: the title is in the 44px of the bar, no ↵ hints, and How sure starts no lower for it', { timeout: 60000 }, async (t) => {
  const phone = { ...FULL, ...LIGHT, platform: 'mobile', deviceCapabilities: { touch: true, hover: false } };
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } }, phone, { width: 390, touch: true });
  try {
    await teach(bridge, 'quicksort');
    await opened(frame);
    await until(() => hostColours(frame), Boolean, "the chat's colours");
    const head = () => frame.evaluate(() => ({ title: document.getElementById('title').checkVisibility(), tall: document.getElementById('head').offsetHeight }));
    const goalHead = await head();
    const hints = () => frame.evaluate(() => [...document.querySelectorAll('.step[data-state="now"] .kbd')].filter((k) => k.getClientRects().length).length);
    const goalHints = await hints();

    await toQuestions(frame);
    assert.equal(await at(frame), 'step-check');
    await now(frame).locator('.opt').first().click();
    const sureTop = () => frame.evaluate(() => Math.round(document.querySelector('.step[data-state="now"] .sure').getBoundingClientRect().top + scrollY));
    const titled = await sureTop();
    // Without the title, the step would start no higher.
    const without = await frame.evaluateHandle(() => {
      const style = document.head.appendChild(document.createElement('style'));
      style.textContent = '#title-h { display: none; }';
      return style;
    });
    const untitled = await sureTop();
    await without.evaluate((style) => style.remove());
    t.diagnostic(`How sure starts at ${titled}px (without the title in the bar, ${untitled}px)`);
    assert.deepEqual(goalHead, { title: true, tall: 44 }, 'the title in a bar 44px tall on the opening card');
    assert.deepEqual(await head(), goalHead, 'and on a step');
    assert.equal(goalHints, 0, 'no ↵ on a touch screen');
    assert.equal(titled, untitled, 'the title takes no room from the step');
    assert.equal(await hints(), 0, 'no ↵ with How sure');
    const spill = await frame.evaluate(() => [...document.querySelectorAll('.step[data-state="now"] .sure .seg')].map((s) => s.scrollWidth - s.clientWidth));
    assert.deepEqual(spill, [0, 0, 0], 'each label fits its segment');
    await shoot(tab, frame, 'fit-phone');

    // On a phone the bar opens Contents, wherever on it the tap lands: on the title too, once the chat has made the frame as
    // tall as the card, which the answer made taller.
    await steady(frame);
    const title = await frame.locator('#title').boundingBox();
    await tab.touchscreen.tap(title.x + 20, title.y + title.height / 2);
    await frame.locator('#step-map .map-row').first().click();
    assert.equal(await at(frame), 'step-goal');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('inline, settings leave out the style, and The whole lesson opens in full screen', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } }, FULL);
  try {
    await teach(bridge, 'quicksort');
    await opened(frame);
    const n = results.quicksort.result.structuredContent.lesson.blocks.length + 2;
    await press(frame);
    await frame.locator('#settings-btn').click();
    const rows = () => frame.evaluate(() => [...document.querySelectorAll('#settings fieldset')].filter((f) => f.offsetParent).map((f) => f.querySelector('legend').textContent));
    assert.deepEqual(await rows(), ['Show', 'Mode', 'Text', 'Font', 'Checks'], 'no Style row in the chat');
    const view = () => frame.evaluate(() => ({ open: document.querySelectorAll('.step[data-state="now"]').length, picked: document.querySelector('input[name="view"]:checked').value }));

    await frame.locator('label.seg', { hasText: 'Whole lesson' }).click();
    await until(() => seen.modes, (m) => m.length === 1, 'the fullscreen request');
    assert.equal(seen.modes[0], 'fullscreen');
    await until(view, (v) => v.open === n, 'the whole lesson in full screen');
    assert.equal((await view()).picked, 'whole');
    assert.ok((await rows()).includes('Style'), 'the Style row in full screen');
    const style = () => frame.evaluate(() => document.documentElement.dataset.style);
    assert.equal(await style(), 'claude');
    await frame.locator('#style-pick label.seg', { hasText: 'Paper' }).click();
    assert.equal(await style(), 'paper', 'a style picked in full screen shows at once');

    // Back in the chat: one step at a time again; the choice is kept for full screen.
    await frame.locator('#full-btn').click();
    await until(() => seen.modes, (m) => m.length === 2, 'the request to go back');
    await until(view, (v) => v.open === 1, 'one step in the chat');
    assert.deepEqual(await view(), { open: 1, picked: 'steps' });
    assert.ok(!(await rows()).includes('Style'));
    assert.equal(await style(), 'claude', "Claude's look in the chat");
    await frame.locator('#full-btn').click();
    await until(view, (v) => v.open === n, 'the whole lesson again in full screen');
    assert.equal(await style(), 'paper', 'and the style picked there');
    await frame.locator('#full-btn').click();
    await until(view, (v) => v.open === 1, 'one step in the chat again');

    // A host that says no: the lesson stays one step at a time, and a line under the choice says so.
    bridge.onrequestdisplaymode = async ({ mode }) => {
      seen.modes.push(mode);
      return { mode: 'inline' };
    };
    await frame.locator('label.seg', { hasText: 'Whole lesson' }).click();
    await until(() => seen.modes, (m) => m.length === 5, 'the refused request');
    await until(view, (v) => v.picked === 'steps', 'the choice undone');
    assert.deepEqual(await view(), { open: 1, picked: 'steps' });
    const said = frame.locator('#settings #mode-note');
    assert.ok(await said.isVisible(), 'the line shows under the choice');
    assert.match(await said.textContent(), /^The chat didn’t move the lesson\./);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test("the head's buttons and the rail's are 44px tall to tap, and so is a phone's bar", { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } }, { ...FULL, ...LIGHT }, { width: 600, touch: true });
  try {
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    await press(frame);
    // Each button in view answers a tap anywhere in 44px of height, centred on it, and not just past that. (The rail's
    // numbers are 44px apart on a touch screen: page-tests/host-outline.js.)
    const reach = () =>
      frame.evaluate(() =>
        [...document.querySelectorAll('#segs, #bar button, #map-btn')].filter((b) => b.offsetParent !== null).map((b) => {
          const r = b.getBoundingClientRect();
          const x = r.left + r.width / 2;
          const pad = (44 - r.height) / 2;
          const hits = (y) => b.contains(document.elementFromPoint(x, y));
          return { button: b.getAttribute('aria-label') ?? b.innerText.trim(), in: hits(r.top - pad + 0.5) && hits(r.bottom + pad - 0.5), out: hits(r.top - pad - 1.5) || hits(r.bottom + pad + 1.5) };
        }),
      );
    const height = async () => Math.round((await frame.locator('#head').boundingBox()).height);

    // Wider than a phone: Ask, full screen and settings beside the title, and the button over the rail that opens Contents.
    await steady(frame);
    const wide = await reach();
    assert.deepEqual(wide.map((b) => b.button), ['Ask about this step', 'Expand', 'Settings', 'Contents'], JSON.stringify(wide));
    assert.deepEqual(wide.filter((b) => !b.in || b.out), [], 'every button 44px tall to tap');

    // On a phone the title over the track of marks opens Contents: one bar, no taller than what there is to tap.
    await tab.evaluate(() => (document.getElementById('f').style.width = '390px'));
    await until(() => frame.evaluate(() => innerWidth), (w) => w === 390, 'the phone width');
    await steady(frame);
    assert.equal(await height(), 44, 'the bar is one row');
    const phone = await reach();
    assert.deepEqual(phone.map((b) => b.button), ['Contents', 'Ask about this step', 'Expand', 'Settings'], JSON.stringify(phone));
    assert.deepEqual(phone.filter((b) => !b.in || b.out), [], 'every button 44px tall to tap, the title and the marks too');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// The Python lesson, for a code block's line numbers.
let python = null;
before(async () => {
  const ex = await load('python-basics');
  const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
  const args = { research: saved.structuredContent.research, lesson: ex.lesson };
  python = { args, result: await client.callTool({ name: 'teach', arguments: args }) };
  assert.notEqual(python.result.isError, true, python.result.content?.[0]?.text);
});

test("a focused line number shows its ring on the code in Claude's light look", { timeout: 60000 }, async () => {
  const { tab, frame, bridge } = await openHost({ updateModelContext: { text: {} } }, { ...FULL, ...LIGHT });
  try {
    // Python is not needed to focus a line, so it is not fetched.
    await tab.route(/cdn\.jsdelivr\.net/, (route) => route.abort());
    await bridge.sendToolInput({ arguments: python.args });
    await bridge.sendToolResult(python.result);
    await opened(frame);
    while ((await at(frame)) !== 'step-predict-list') await press(frame);
    await now(frame).locator('.code-gutter .ln').first().focus();
    await tab.keyboard.press('Shift+Tab');
    await tab.keyboard.press('Tab');
    const ring = await frame.evaluate(() => {
      const ln = document.activeElement;
      const rgb = (c) => {
        const probe = document.body.appendChild(document.createElement('i'));
        probe.style.color = c;
        const [r, g, b, a = 1] = getComputedStyle(probe).color.match(/[\d.]+/g).map(Number);
        probe.remove();
        return { r, g, b, a };
      };
      const lum = ({ r, g, b }) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
      const bg = rgb(getComputedStyle(ln.closest('.code-wrap')).backgroundColor);
      const ring = rgb(getComputedStyle(ln).outlineColor);
      const seen = { r: ring.r * ring.a + bg.r * (1 - ring.a), g: ring.g * ring.a + bg.g * (1 - ring.a), b: ring.b * ring.a + bg.b * (1 - ring.a) };
      const [hi, lo] = [lum(seen), lum(bg)].sort((x, y) => y - x);
      return { line: ln.classList.contains('ln'), visible: ln.matches(':focus-visible'), contrast: (hi + 0.05) / (lo + 0.05) };
    });
    assert.ok(ring.line && ring.visible, JSON.stringify(ring));
    assert.ok(ring.contrast >= 3, `the ring stands out from the code: ${ring.contrast.toFixed(2)}:1`);
  } finally {
    await tab.close();
  }
});
