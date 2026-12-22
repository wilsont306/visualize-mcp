// npm run test:host (this file: node --test page-tests/host-fix-frame.js)
//
// Each card lands in view, and the host's modes behave. Inline, the chat scrolls a frame as tall as the page, so only
// the screen can say where a card opened: here the frame sits in a chat with messages above and below it, scrolled as
// the window (a phone's browser) or as a box (Claude's chat column), and the student presses each button where a thumb
// reaches it. Every new card opens with its heading on the screen, on a phone and in a 717px chat; in full screen it
// opens under the step bar, and the steps card's last controls stay above the host's bottom inset; inline on a phone
// the 3D model goes with the step in play; under a cap the main button is in reach and Try it shows its Check; going
// to full screen keeps the field being typed in; the practice page says a long step goes on and keeps to one step at
// a time; the buttons that change the view are named for what they do in any host, and a request the host turns down
// says so by its button, wherever the card is scrolled to; and in full screen on a phone a question sent to the chat
// offers the way back to it.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { useHost, results, client, load, openHost, until, now, opened, at, SHOTS } from './harness.js';

useHost();

const CAPS = { updateModelContext: { text: {} }, message: { text: {} }, openLinks: {} };
const BOTH = ['inline', 'fullscreen'];
const MOBILE = { platform: 'mobile', deviceCapabilities: { touch: true, hover: false } };
const PHONE = { width: 390, height: 780 };
// Claude's header and message box over a full-screen view on a phone, as its mobile guidelines describe them.
const CLAUDE_BARS = { top: 100, right: 0, bottom: 110, left: 0 };
// Claude's dark look, as it passes its colours (its design guidelines' tokens, each as light-dark()).
const TOKENS = {
  '--color-background-primary': ['#FFFFFF', '#30302E'],
  '--color-background-secondary': ['#F5F4ED', '#262624'],
  '--color-background-tertiary': ['#FAF9F5', '#141413'],
  '--color-text-primary': ['#141413', '#FAF9F5'],
  '--color-text-secondary': ['#3D3D3A', '#C2C0B6'],
  '--color-text-tertiary': ['#73726C', '#9C9A92'],
  '--color-border-primary': ['rgba(31, 30, 29, 0.4)', 'rgba(222, 220, 209, 0.4)'],
  '--color-border-secondary': ['rgba(31, 30, 29, 0.3)', 'rgba(222, 220, 209, 0.3)'],
  '--color-border-tertiary': ['rgba(31, 30, 29, 0.15)', 'rgba(222, 220, 209, 0.15)'],
  '--color-ring-primary': ['rgba(20, 20, 19, 0.7)', 'rgba(250, 249, 245, 0.7)'],
};
const DARK = { theme: 'dark', styles: { variables: Object.fromEntries(Object.entries(TOKENS).map(([k, [light, dark]]) => [k, `light-dark(${light}, ${dark})`])) } };

// The Python lesson too: the harness teaches the other two examples.
before(async () => {
  const ex = await load('python-basics');
  const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
  const args = { research: saved.structuredContent.research, lesson: ex.lesson };
  results['python-basics'] = { args, result: await client.callTool({ name: 'teach', arguments: args }) };
  assert.notEqual(results['python-basics'].result.isError, true, results['python-basics'].result.content?.[0]?.text);
});
const LESSONS = ['quicksort', 'balisong-y2k', 'python-basics'];

const frames = (frame, n = 2) =>
  frame.evaluate(
    (k) =>
      new Promise((done) => {
        const next = (left) => (left ? requestAnimationFrame(() => next(left - 1)) : done());
        next(k);
      }),
    n,
  );

// The lesson in a chat on a screen this size: messages above the frame and below it, the chat scrolled as the window
// or as a box. Python is not fetched: a code step then says so, and its Skip still moves on.
async function inChat({ screen = PHONE, width = screen.width, context = {}, above = 140, below = 260, scroll = 'window', touch = true } = {}) {
  const host = await openHost(CAPS, { ...DARK, displayMode: 'inline', availableDisplayModes: BOTH, ...(touch ? MOBILE : {}), ...context }, { width, touch });
  host.tab.setDefaultTimeout(15000);
  await host.tab.route(/cdn\.jsdelivr\.net/, (route) => route.abort());
  await host.tab.setViewportSize(screen);
  await host.tab.evaluate(
    ([up, down, box, phone]) => {
      const f = document.getElementById('f');
      const message = (px, text) => {
        const m = document.createElement('div');
        m.textContent = text;
        m.style.cssText = `height:${px}px;overflow:hidden;box-sizing:border-box;padding:8px 14px;font:15px/1.45 sans-serif;color:#9C9A92`;
        return m;
      };
      f.before(message(up, 'Teach me this, step by step. Here is a lesson: tap through it, and ask me anything as you go.'));
      f.after(message(down, 'Take it a step at a time.'));
      document.documentElement.style.colorScheme = 'dark';
      document.body.style.background = '#262624';
      if (box) {
        document.documentElement.style.height = '100%';
        document.documentElement.style.overflow = 'hidden';
        Object.assign(document.body.style, { height: '100%', overflowY: 'auto', overflowX: 'hidden' });
      }
      // A phone's scrollbars take no room.
      if (phone) (box ? document.body : document.documentElement).style.scrollbarWidth = 'none';
      window.__chat = () => (box ? document.body : document.scrollingElement);
    },
    [above, below, scroll === 'box', touch],
  );
  return { ...host, screen, touch, cap: context.containerDimensions?.maxHeight ?? Infinity };
}
// The lesson in full screen on a phone, or in a side panel on a computer (touch: false): the frame is the screen.
// insets: the host's bars over it.
async function fullScreen({ screen = PHONE, insets = null, touch = true } = {}) {
  const context = { ...DARK, displayMode: 'fullscreen', availableDisplayModes: BOTH, ...(touch ? MOBILE : { platform: 'web', deviceCapabilities: { touch: false, hover: true } }), containerDimensions: { width: screen.width, height: screen.height }, ...(insets ? { safeAreaInsets: insets } : {}) };
  const host = await openHost(CAPS, context, { width: screen.width, touch });
  host.tab.setDefaultTimeout(15000);
  await host.tab.route(/cdn\.jsdelivr\.net/, (route) => route.abort());
  await host.tab.setViewportSize(screen);
  host.setContext({}); // the frame fills the screen
  await until(() => host.tab.evaluate(() => Math.round(document.getElementById('f').getBoundingClientRect().height)), (px) => px === screen.height, 'the frame to fill the screen');
  // The host's bars, drawn over the view where they are.
  if (insets) {
    await host.tab.evaluate(([top, bottom]) => {
      for (const [edge, px] of [['top', top], ['bottom', bottom]]) {
        const bar = document.body.appendChild(document.createElement('div'));
        bar.style.cssText = `position:fixed;left:0;right:0;${edge}:0;height:${px}px;background:rgba(120,120,120,.6);pointer-events:none;z-index:5`;
      }
    }, [insets.top, insets.bottom]);
  }
  return { ...host, screen, touch, full: true, insets: insets ?? { top: 0, bottom: 0 } };
}
async function teach(h, name, { lesson = results[name].result.structuredContent.lesson, media } = {}) {
  const { args, result } = results[name];
  await h.bridge.sendToolInput({ arguments: { ...args, lesson } });
  await h.bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, lesson, ...(media ? { media } : {}) } });
  await opened(h.frame);
  await settled(h);
}
// Drawn, with the frame as tall as the page asks (up to the cap), as the chat sizes it.
async function settled(h) {
  await frames(h.frame);
  if (h.full) return frames(h.frame, 3);
  await until(
    async () => [h.seen.sizes.at(-1), await h.tab.evaluate(() => document.getElementById('f').getBoundingClientRect().height)],
    ([asked, shown]) => asked !== undefined && Math.abs(Math.min(asked, h.cap) - shown) <= 1,
    'the frame to take the height the page asks for',
  );
  await frames(h.frame, 3);
}
// Where a part of the page is on the screen: its top and bottom past the chat's scroll, and its middle across. null if
// it isn't shown.
async function onScreen(h, selector) {
  const f = await h.tab.evaluate(() => {
    const r = document.getElementById('f').getBoundingClientRect();
    return { top: r.top, left: r.left };
  });
  const r = await h.frame.evaluate((s) => {
    const e = document.querySelector(s);
    if (!e || !e.getClientRects().length) return null;
    const b = e.getBoundingClientRect();
    return { top: b.top, bottom: b.bottom, x: (b.left + b.right) / 2 };
  }, selector);
  return r && { top: Math.round(f.top + r.top), bottom: Math.round(f.top + r.bottom), x: f.left + r.x };
}
const wholly = (h, box, top = 0, foot = h.screen.height) => Boolean(box) && box.top >= top - 0.5 && box.bottom <= foot + 0.5;
// A button pressed as a thumb reaches it: what scrolls (the chat inline, the page in full screen) scrolls until the
// button sits at 85% of the screen's height, and it is tapped there.
async function thumb(h, selector) {
  const r = await onScreen(h, selector);
  assert.ok(r, `${selector} to press`);
  const by = Math.round(r.bottom - h.screen.height * 0.85);
  if (h.full) await h.frame.evaluate((px) => scrollBy(0, px), by);
  else await h.tab.evaluate((px) => (window.__chat().scrollTop += px), by);
  await pressHere(h, selector);
}
// A button pressed where it is on the screen now.
async function pressHere(h, selector) {
  const s = await onScreen(h, selector);
  if (h.touch) await h.tab.touchscreen.tap(s.x, (s.top + s.bottom) / 2);
  else await h.tab.mouse.click(s.x, (s.top + s.bottom) / 2);
  await settled(h);
}
// Marks a button of the open card to press: the first one, of these kinds, that is shown and on. Returns its selector
// and its words.
const mark = (frame, kinds) =>
  frame.evaluate((want) => {
    const card = document.querySelector('.step[data-state="now"]');
    const shown = (b) => b && b.getClientRects().length > 0 && b.getAttribute('aria-disabled') !== 'true';
    const find = {
      skip: () => [...card.querySelectorAll('.acts .sec button')].find((b) => b.textContent.trim() === 'Skip' && shown(b)),
      main: () => [card.querySelector('.acts [data-primary]')].find(shown),
      // The bar's next step: its arrow on a phone, else the strip's next number.
      onward: () => [document.getElementById('onward'), document.querySelector('#chips [aria-current="step"]')?.closest('li')?.nextElementSibling?.querySelector('button')].find(shown),
    };
    const pick = want.map((k) => find[k]?.() ?? (k.startsWith('text:') ? [...card.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(k.slice(5)) && shown(b)) : null)).find(Boolean);
    if (!pick) return null;
    const n = String(Number(document.body.dataset.presses ?? 0) + 1);
    pick.dataset.press = n;
    document.body.dataset.presses = n;
    return { selector: `[data-press="${n}"]`, text: pick.textContent.trim() || pick.getAttribute('aria-label') };
  }, kinds);
async function tap(h, kinds) {
  const press = await mark(h.frame, kinds);
  assert.ok(press, `a button to press: ${kinds.join(' or ')}`);
  await thumb(h, press.selector);
  return press;
}
// Walks the lesson to its recap, pressing where a thumb reaches: Skip where the card has it, else its main button,
// else the bar's next step. Each press: the card it left and the one open after it, what was pressed, and where the
// open card's header, its main button and the step bar are on the screen.
async function walk(h, { shot = null, record = null } = {}) {
  const presses = [];
  for (let n = 0; n < 90 && (await at(h.frame)) !== 'step-recap'; n++) {
    const from = await at(h.frame);
    const press = await tap(h, ['skip', 'main', 'onward']);
    const to = await at(h.frame);
    const head = await onScreen(h, `#${to} .cell-h`);
    presses.push({ from, to, after: press.text, head, main: await onScreen(h, `#${to} .acts [data-primary]`), bar: await onScreen(h, '#bar'), room: await onScreen(h, '#room'), ...(record ? await record(to) : {}) });
    if (shot && to === shot.at && from !== to) await snap(h, shot.name);
  }
  assert.equal(await at(h.frame), 'step-recap', 'the walk reaches the recap');
  return presses;
}
const landings = (presses) => presses.filter((p) => p.to !== p.from);
const brief = (p) => ({ to: p.to, after: p.after, head: p.head && [p.head.top, p.head.bottom] });
// What went wrong on the page, past Python, which is not fetched here.
const errors = (h) => h.seen.errors.filter((e) => !/ERR_FAILED|Failed to load resource|jsdelivr/.test(e));
// The screen as the student sees it, saved when SHOTS names a folder.
const snap = (h, name) => SHOTS && h.tab.screenshot({ path: join(SHOTS, `${name}.png`) });

// ---- phone-1: inline, every card opens with its heading on the screen ------------------------------------------

for (const [screen, width, scrolls] of [[PHONE, 390, ['window', 'box']], [{ width: 760, height: 700 }, 717, ['window']]]) {
  for (const name of LESSONS) {
    for (const scroll of scrolls) {
      const below = scroll === 'box' ? 900 : 260;
      test(`inline at ${width}px on a ${screen.height}px-tall screen, every card of ${name} opens with its heading on the screen (the chat scrolls as ${scroll === 'box' ? 'a box' : 'the window'}, with ${below}px of it under the lesson)`, { timeout: 180000 }, async () => {
        const h = await inChat({ screen, width, scroll, below, touch: width < 600 });
        try {
          await teach(h, name);
          const shot = width < 600 && scroll === 'box' && name === 'balisong-y2k' ? { at: 'step-you-vs-pro', name: 'fix-frame' } : null;
          const cards = landings(await walk(h, { shot }));
          assert.ok(cards.length >= 8, `the walk opened ${cards.length} cards`);
          const off = cards.filter((p) => !wholly(h, p.head));
          assert.deepEqual(off.map(brief), [], `cards that opened with their heading off the screen, of ${cards.length}`);
          // The line at the top of a step that needs more room comes into view with it.
          const cut = cards.filter((p) => p.room && !wholly(h, p.room));
          assert.deepEqual(cut.map((p) => ({ ...brief(p), room: [p.room.top, p.room.bottom] })), [], 'cards that opened with the "needs more room" line off the screen');
          assert.deepEqual(errors(h), []);
        } finally {
          await h.tab.close();
        }
      });
    }
  }
}

// ---- phone-3: in full screen on a phone, under the bar and above the host's bottom inset -----------------------

for (const insets of [null, CLAUDE_BARS]) {
  test(`in full screen on a phone${insets ? ", under Claude's header and message box," : ''} every card of balisong-y2k opens under the step bar, and the steps card brings Next or Check above the bottom inset wherever it fits with the step`, { timeout: 180000 }, async () => {
    const h = await fullScreen({ insets });
    try {
      await teach(h, 'balisong-y2k');
      // On the steps card: the stuck model, and the step in play (or the Try it box) under it.
      const record = async (to) => (to !== 'step-how' ? {} : { model: await onScreen(h, '#step-how .steps-rig'), step: (await onScreen(h, '#step-how .try-it:not([hidden])')) ?? (await onScreen(h, '#step-how .step-list button[aria-current="step"]')) });
      const presses = await walk(h, { record, ...(insets ? { shot: { at: 'step-how', name: 'fix-frame-full' } } : {}) });
      const foot = h.screen.height - h.insets.bottom;
      const under = landings(presses).filter((p) => !wholly(h, p.head, Math.max(h.insets.top, p.bar?.bottom ?? 0), foot));
      assert.deepEqual(under.map((p) => ({ ...brief(p), bar: p.bar && [p.bar.top, p.bar.bottom] })), [], 'cards that opened with their header under a bar');
      // After each Next and after Try it, the button for the next move is above the bottom inset where it fits there with
      // the step in play (or the box) under the model; where they don't fit together, the step comes first, right under
      // the model, and the button is a scroll away.
      const steps = presses.filter((p) => p.from === 'step-how' && p.to === 'step-how');
      assert.ok(steps.length >= 4, JSON.stringify(steps.map(brief)));
      const missed = steps.filter((p) => !wholly(h, p.main, 0, foot) && !(Math.abs(p.step.top - p.model.bottom) <= 1 && p.main.bottom - p.step.top > foot - 8 - p.model.bottom));
      const shown = (p) => ({ after: p.after, model: [p.model.top, p.model.bottom], step: [p.step.top, p.step.bottom], main: [p.main.top, p.main.bottom] });
      assert.deepEqual(missed.map(shown), [], `the steps card's button under the bottom inset (from ${foot}px) where it fitted with the step`);
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  });
}

// ---- phone-5: inline on a phone, the 3D model goes with the step in play --------------------------------------

test('inline on a phone with no cap, the 3D model goes with the step in play: after each Next, after Try it and after a pick of where it went wrong, the model and the step are on the screen together', { timeout: 120000 }, async () => {
  const h = await inChat({ below: 900, scroll: 'box' });
  try {
    await teach(h, 'balisong-y2k');
    const how = results['balisong-y2k'].args.lesson.blocks.find((b) => b.type === 'steps');
    while ((await at(h.frame)) !== `step-${how.id}`) await tap(h, ['main']);
    const card = `#step-${how.id}`;
    const seen = async (what) => {
      const parts = { model: await onScreen(h, `${card} .rig-stage`), step: await onScreen(h, `${card} .step-list button[aria-current="step"]`) };
      const out = Object.entries(parts).filter(([, box]) => !wholly(h, box));
      assert.deepEqual(out, [], `${what}: on the screen ${JSON.stringify(parts)}`);
      return parts;
    };
    await seen('the card opened');
    for (let i = 1; i < how.items.length; i++) {
      await tap(h, ['main']);
      const parts = await seen(`after Next to step ${i + 1}`);
      assert.ok(parts.model.bottom <= parts.step.top + 1, `the model is above the step in play: ${JSON.stringify(parts)}`);
      if (i === 2) await snap(h, 'fix-frame-model');
    }
    // Try it: the whole move once more, with the count box and its Check.
    await tap(h, ['main']);
    const tried = { model: await onScreen(h, `${card} .rig-stage`), field: await onScreen(h, `${card} .try-it input`), check: await onScreen(h, `${card} .acts [data-primary]`) };
    assert.deepEqual(Object.entries(tried).filter(([, box]) => !wholly(h, box)), [], `Try it: on the screen ${JSON.stringify(tried)}`);
    // Under the target, the step that went wrong opens again with the model above it.
    await h.frame.locator(`${card} .try-it input`).fill('5');
    await tap(h, ['main']);
    await until(() => h.frame.locator(`${card} .band`).textContent(), (t) => /^5 of 10 worked/.test(t), 'the count marked');
    await tap(h, ['text:3.']);
    await until(() => h.frame.evaluate((c) => [...document.querySelectorAll(`${c} .step-list > li > button`)].findIndex((b) => b.getAttribute('aria-current') === 'step'), card), (k) => k === 2, 'step 3 in play again');
    await settled(h);
    const back = await seen('after picking step 3');
    assert.ok(back.model.bottom <= back.step.top + 1, `the model is above step 3: ${JSON.stringify(back)}`);
    assert.deepEqual(errors(h), []);
  } finally {
    await h.tab.close();
  }
});

// ---- phone-2: under a cap, the main button is in reach ----------------------------------------------------------

// The open card's main button in the frame's view: its top and bottom, the frame's height, and whether the "needs more
// room" line shows.
const mainInFrame = (frame) =>
  frame.evaluate(() => {
    const b = document.querySelector('.step[data-state="now"] .acts [data-primary]').getBoundingClientRect();
    return { top: Math.round(b.top), bottom: Math.round(b.bottom), view: innerHeight, line: !document.getElementById('room').hidden };
  });

test('under a cap on a phone, the "needs more room" line shows only for a step whose actions are past the cap: it no longer pushes out a button that fit', { timeout: 60000 }, async () => {
  const h = await inChat({ context: { containerDimensions: { maxHeight: 500 } } });
  try {
    await teach(h, 'quicksort');
    await tap(h, ['main']);
    assert.equal(await at(h.frame), 'step-idea');
    const main = await mainInFrame(h.frame);
    assert.ok(!main.line && main.bottom <= main.view, `Continue is in the 500px frame, with no line above it: ${JSON.stringify(main)}`);
    assert.deepEqual(errors(h), []);
  } finally {
    await h.tab.close();
  }
});

// A stand-in for a Commons photo, as wide and tall as the lesson says.
const picture = (w, h) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#6C8EA8"/><circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) / 4}" fill="#D9A441"/></svg>`);
const PHOTO = { lesson: { file: 'Stand-in.jpg', src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/Stand-in.jpg/960px-Stand-in.jpg', page: 'https://commons.wikimedia.org/wiki/File:Stand-in.jpg', width: 960, height: 540, author: 'A. Person', license: 'CC BY-SA 4.0', alt: 'What it looks like done', caption: 'What it looks like done' } };

test('under a cap on a phone, the opening card with a photo keeps Show me step 1 in the cap: the photo goes under the buttons there, and back over them when the cap is gone', { timeout: 90000 }, async () => {
  for (const name of ['quicksort', 'python-basics']) {
    const h = await inChat({ context: { containerDimensions: { maxHeight: 600 } } });
    try {
      await h.tab.route(/upload\.wikimedia\.org/, (route) => route.fulfill({ contentType: 'image/svg+xml', body: picture(960, 540) }));
      await teach(h, name, { media: PHOTO });
      await until(() => h.frame.evaluate(() => document.querySelector('#cell-goal .photo img')?.naturalWidth > 0), Boolean, 'the photo');
      await settled(h);
      const main = await mainInFrame(h.frame);
      assert.ok(!main.line && main.bottom <= main.view, `${name}: Show me step 1 is in the 600px frame, with no line: ${JSON.stringify(main)}`);
      const order = () => h.frame.evaluate(() => {
        const top = (s) => document.querySelector(s).getBoundingClientRect().top;
        return { photo: Math.round(top('#cell-goal .photo')), buttons: Math.round(top('#cell-goal .acts')), goal: Math.round(top('#goal-title')) };
      });
      const low = await order();
      assert.ok(low.photo > low.buttons, `${name}: the photo is under the buttons: ${JSON.stringify(low)}`);
      if (name === 'quicksort') await snap(h, 'fix-frame-opening');
      // With room for it all, the photo is back over the buttons, under the goal.
      h.setContext({ containerDimensions: { maxHeight: 2000 } });
      await until(order, (o) => o.photo < o.buttons && o.photo > o.goal, `${name}: the photo back under the goal`);
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  }
});

// ---- chat-6: under a cap, Try it shows its count box and Check together ------------------------------------------

test('under a cap at 717px, Try it brings its count box and Check into view together', { timeout: 90000 }, async () => {
  for (const cap of [500, 600]) {
    const h = await inChat({ screen: { width: 760, height: 900 }, width: 717, touch: false, context: { containerDimensions: { maxHeight: cap } } });
    try {
      await teach(h, 'balisong-y2k');
      const how = results['balisong-y2k'].args.lesson.blocks.find((b) => b.type === 'steps');
      while ((await at(h.frame)) !== `step-${how.id}`) await h.frame.locator('.step[data-state="now"] .acts [data-primary]').click();
      for (let i = 1; i < how.items.length; i++) await h.frame.locator('.step[data-state="now"] .acts [data-primary]').click();
      await h.frame.locator('.step[data-state="now"] .acts [data-primary]', { hasText: 'Try it' }).click();
      await settled(h);
      const shown = await h.frame.evaluate(() => {
        const box = (s) => {
          const r = document.querySelector(`.step[data-state="now"] ${s}`).getBoundingClientRect();
          return [Math.round(r.top), Math.round(r.bottom)];
        };
        return { view: innerHeight, field: box('.try-it input'), check: box('.acts [data-primary]'), focused: document.activeElement.matches('.try-it input') };
      });
      const said = `under a ${cap}px cap: ${JSON.stringify(shown)}`;
      assert.ok(shown.field[0] >= 0 && shown.check[1] <= shown.view, `the field and Check in view ${said}`);
      assert.ok(shown.focused, `the field has the keyboard ${said}`);
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  }
});

// ---- chat-2: going to full screen mid-answer keeps the field ----------------------------------------------------

// The open card's field and main button in the frame's view, and whether the field has the keyboard.
const fieldNow = (frame, field) =>
  frame.evaluate((s) => {
    const f = document.querySelector(`.step[data-state="now"] ${s}`);
    const r = f.getBoundingClientRect();
    const go = document.querySelector('.step[data-state="now"] .acts [data-primary]').getBoundingClientRect();
    return { view: innerHeight, field: [Math.round(r.top), Math.round(r.bottom)], main: [Math.round(go.top), Math.round(go.bottom)], focused: document.activeElement === f, value: f.value };
  }, field);

test('going to full screen in the middle of an answer keeps the field being typed in on the screen, with the keyboard: when the host moves the view and from the page\'s own button; a field the student left is left as it is', { timeout: 150000 }, async () => {
  // text: plain words in the card, which a tap leaves the field for.
  const cases = [
    { name: 'quicksort', to: 'step-run', field: '.algo-practice input', text: '.algo-practice .q', typed: '1, 2, 3', open: (frame) => frame.locator('.step[data-state="now"] .acts button', { hasText: 'Try one yourself' }).click() },
    { name: 'balisong-y2k', to: 'step-how', field: '.try-it input', text: '.try-it p', typed: '7', open: async (frame) => {
      for (let i = 0; i < 3; i++) await frame.locator('.step[data-state="now"] .acts [data-primary]').click();
      await frame.locator('.step[data-state="now"] .acts [data-primary]', { hasText: 'Try it' }).click();
    } },
  ];
  for (const c of cases) {
    for (const by of ['host', 'page', 'left']) {
      const h = await inChat({ screen: { width: 760, height: 800 }, width: 717, touch: false });
      try {
        await teach(h, c.name);
        while ((await at(h.frame)) !== c.to) await h.frame.locator('.step[data-state="now"] .acts [data-primary]').click();
        await c.open(h.frame);
        const field = h.frame.locator(`.step[data-state="now"] ${c.field}`);
        await field.fill(c.typed);
        await settled(h);
        if (by === 'left') await h.frame.locator(`.step[data-state="now"] ${c.text}`).first().click();
        if (by === 'host') h.setContext({ displayMode: 'fullscreen' });
        else await h.frame.locator('#full-btn').click();
        await until(() => h.tab.evaluate(() => Math.round(document.getElementById('f').getBoundingClientRect().height)), (px) => px === 800, 'the frame in full screen');
        await until(() => h.frame.evaluate(() => document.documentElement.dataset.display), (d) => d === 'fullscreen', 'the page in full screen');
        await frames(h.frame, 4);
        const f = await fieldNow(h.frame, c.field);
        const said = `${c.name}, full screen from the ${by === 'left' ? 'page, the field left before' : by}: ${JSON.stringify(f)}`;
        assert.equal(f.value, c.typed, said);
        if (by === 'left') assert.ok(!f.focused, `a field the student left doesn't take the keyboard back: ${said}`);
        else {
          assert.ok(f.field[0] >= 0 && f.field[1] <= f.view, `the field is in view: ${said}`);
          assert.ok(f.main[1] <= f.view, `its button is in view with it: ${said}`);
          assert.ok(f.focused, `the field has the keyboard: ${said}`);
        }
        assert.deepEqual(errors(h), []);
      } finally {
        await h.tab.close();
      }
    }
  }
});

// ---- code-3: the practice page ------------------------------------------------------------------------------------

test('the practice page in the chat says a step taller than the cap goes on below, with no button to full screen, and keeps to one step at a time', { timeout: 90000 }, async () => {
  const { tools } = await client.listTools();
  const page = (await client.readResource({ uri: tools.find((t) => t.name === 'practice')._meta.ui.resourceUri })).contents[0];
  const args = {
    research: results.quicksort.args.research,
    problems: [
      { kind: 'number', q: 'A coach lines up 5 runners already sorted by time and partitions them with the slowest as the pivot, again and again. How many comparisons with a pivot in all?', answer: 10, hint: 'Count the comparisons in each pass.', solution: ['The first pass compares 4 runners with the pivot.', 'The next passes compare 3, then 2, then 1.', 'So 4 + 3 + 2 + 1 = 10.'] },
      { kind: 'number', q: 'The same coach lines up 7 runners already sorted by time. How many comparisons with a pivot now?', answer: 21, solution: ['6 + 5 + 4 + 3 + 2 + 1 = 21.'] },
    ],
    sources: [2],
  };
  const result = await client.callTool({ name: 'practice', arguments: args });
  assert.notEqual(result.isError, true, result.content?.[0]?.text);
  const { tab, frame, bridge, seen } = await openHost(CAPS, { displayMode: 'inline', availableDisplayModes: BOTH, containerDimensions: { maxHeight: 480 } }, { width: 717, page: page.text });
  try {
    await tab.setViewportSize({ width: 760, height: 900 });
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    const main = () => frame.locator('.step[data-state="now"] .acts [data-primary]');
    await main().click();
    assert.equal(await at(frame), 'step-practice');
    // Missed twice: the hint, then the worked solution, make the step taller than the cap.
    for (let k = 0; k < 2; k++) {
      await frame.locator('.step[data-state="now"] input.answer').fill('3');
      await main().click();
      await until(() => frame.locator('.step[data-state="now"] .band').textContent(), (t) => /Not/.test(t), 'the miss marked');
      if (k === 0) await main().click(); // Try again
    }
    const room = frame.locator('#room');
    await until(() => room.isVisible(), Boolean, 'the line, once the step is taller than the cap');
    assert.match(await room.textContent(), /^This step goes on below/);
    assert.ok(await frame.locator('#room-btn').isHidden(), 'no button to full screen');
    await frame.evaluate(() => scrollTo(0, 0));
    if (SHOTS) await tab.locator('#f').screenshot({ path: join(SHOTS, 'fix-frame-practice.png') });
    // The whole lesson is not offered in the chat, where it can't show whole: the page stays one step at a time.
    await frame.locator('#settings-btn').click();
    const rows = await frame.evaluate(() => [...document.querySelectorAll('#settings fieldset')].filter((f) => f.offsetParent).map((f) => f.querySelector('legend').textContent));
    assert.ok(!rows.includes('Show'), `no choice of the whole lesson: ${rows}`);
    assert.equal(await frame.locator('.step[data-state="now"]').count(), 1);
    assert.deepEqual(seen.modes, [], 'no display mode was asked for');
    assert.deepEqual(seen.errors.filter((e) => !/ERR_FAILED|Failed to load resource|jsdelivr/.test(e)), []);
  } finally {
    await tab.close();
  }
});

// ---- panel-9 and panel-10: the buttons that change the view -----------------------------------------------------

test('the buttons that change the view are named for what happens in any host: Expand, and Back to the chat', { timeout: 60000 }, async () => {
  const h = await inChat({ screen: { width: 760, height: 900 }, width: 717, touch: false, context: { containerDimensions: { maxHeight: 600 } } });
  try {
    await teach(h, 'quicksort');
    const named = (sel) => h.frame.evaluate((s) => {
      const b = document.querySelector(s);
      return { name: b.getAttribute('aria-label') ?? b.textContent.trim(), title: b.title };
    }, sel);
    assert.deepEqual(await named('#full-top'), { name: 'Expand', title: 'Expand' });
    for (let k = 0; k < 2; k++) await h.frame.locator('.step[data-state="now"] .acts [data-primary]').click();
    assert.equal(await at(h.frame), 'step-run');
    assert.deepEqual(await named('#full-btn'), { name: 'Expand', title: 'Expand' });
    await until(() => h.frame.locator('#room').isVisible(), Boolean, 'the line on the run');
    assert.equal((await h.frame.locator('#room-btn').textContent()).trim(), 'Expand');
    await h.frame.locator('#room-btn').click();
    await until(() => h.frame.evaluate(() => document.getElementById('full-btn').getAttribute('aria-label')), (n) => n === 'Back to the chat', 'the way back');
    assert.deepEqual(await named('#full-btn'), { name: 'Back to the chat', title: 'Back to the chat' });
    assert.deepEqual(errors(h), []);
  } finally {
    await h.tab.close();
  }
});

const TURNED_DOWN = 'The chat didn’t move the lesson.';
// A host that turns down every request to change the view, as Claude does while it waits for the student's OK in the
// chat: the lesson stays as it is shown.
const turnsDown = (h, shown) =>
  (h.bridge.onrequestdisplaymode = async ({ mode }) => {
    h.seen.modes.push(mode);
    return { mode: shown };
  });
// The line that says so, as the student has it: its words, its top and bottom on the screen, and whether all of it is
// in sight: in the frame's view, clear of the host's bars, and with nothing of the page over its words.
async function line(h) {
  const box = await onScreen(h, '#mode-note');
  if (!box) return { seen: false };
  const { text, open } = await h.frame.evaluate(() => {
    const n = document.getElementById('mode-note');
    const words = document.createRange();
    words.selectNodeContents(n);
    return { text: n.textContent, open: [...words.getClientRects()].every((r) => [r.left + 1, r.right - 1].every((x) => n.contains(document.elementFromPoint(x, (r.top + r.bottom) / 2)))) };
  });
  return { seen: open && wholly(h, box, h.insets?.top, h.screen.height - (h.insets?.bottom ?? 0)), text, top: box.top, bottom: box.bottom };
}
// Whether the line is gone: not drawn anywhere on the page, rather than out of sight.
const gone = async (h) => (await onScreen(h, '#mode-note')) === null;
// The line in sight just under the button that asked (or the row it is in), by the selector.
async function saidUnder(h, selector, what) {
  const { said } = await until(
    async () => ({ said: await line(h), button: await onScreen(h, selector) }),
    ({ said, button }) => said.seen && said.top >= button.bottom - 1 && said.top - button.bottom < 20,
    `the line on the screen just under the button, ${what}`,
  );
  assert.equal(said.text, TURNED_DOWN, what);
  return said;
}

test('a request to change the view that the host turns down says so by the button: to expand, and back to the chat', { timeout: 60000 }, async () => {
  const h = await inChat({ screen: { width: 760, height: 900 }, width: 717, touch: false });
  try {
    await teach(h, 'quicksort');
    const grants = h.bridge.onrequestdisplaymode;
    // Turned down from the chat: a line by the button says so.
    turnsDown(h, 'inline');
    await h.frame.locator('#full-top').click();
    await until(() => h.seen.modes, (m) => m.length === 1, 'the request');
    await saidUnder(h, '#full-top', 'from the opening card');
    if (SHOTS) await h.tab.locator('#f').screenshot({ path: join(SHOTS, 'fix-frame-refused.png') });
    // Granted, the line goes; turned down on the way back, it shows again.
    h.bridge.onrequestdisplaymode = grants;
    await h.frame.locator('#full-top').click();
    await until(() => h.frame.evaluate(() => document.documentElement.dataset.display), (d) => d === 'fullscreen', 'full screen');
    assert.ok(await gone(h), 'no line once the view moved');
    turnsDown(h, 'fullscreen');
    await h.frame.locator('#full-top').click();
    await until(() => h.seen.modes, (m) => m.length === 3, 'the request to go back');
    await saidUnder(h, '#full-top', 'from full screen');
    assert.equal(await h.frame.evaluate(() => document.documentElement.dataset.display), 'fullscreen');
    // A new lesson in the frame starts without it.
    await teach({ ...h, full: true }, 'balisong-y2k');
    assert.ok(await gone(h), 'no line on a new lesson');
    assert.deepEqual(errors(h), []);
  } finally {
    await h.tab.close();
  }
});

// Inline, the chat scrolls the frame, so the button can be at the very foot of the screen with nothing under it in sight.
for (const [chat, context] of [['grows the frame', {}], ['caps the frame', { containerDimensions: { maxHeight: 600 } }]]) {
  test(`in a chat on a phone that ${chat}, a request turned down from a button at the foot of the screen brings its line onto the screen`, { timeout: 60000 }, async () => {
    // Beside the title, which takes two lines here, and in the step bar.
    for (const [button, row, step] of [['#full-top', '#title-block', 'step-goal'], ['#full-btn', '#full-btn', 'step-idea']]) {
      const h = await inChat({ above: 740, below: 900, context });
      try {
        await teach(h, 'quicksort');
        if (step !== 'step-goal') await h.frame.locator('.step[data-state="now"] .acts [data-primary]').click();
        assert.equal(await at(h.frame), step);
        await settled(h); // the card lands again when the frame takes its height: the chat scrolls after that
        turnsDown(h, 'inline');
        const { bottom } = await onScreen(h, button);
        await h.tab.evaluate((px) => (window.__chat().scrollTop += px), bottom - h.screen.height);
        assert.equal((await onScreen(h, button)).bottom, h.screen.height, `${button} is at the foot of the screen`);
        await pressHere(h, button);
        await until(() => h.seen.modes, (m) => m.length === 1, 'the request');
        await saidUnder(h, row, `from ${button}`);
        assert.deepEqual(errors(h), []);
      } finally {
        await h.tab.close();
      }
    }
  });
}

test('The whole lesson, turned down, says so under the choice: it stays while the step does, and goes with the next one', { timeout: 60000 }, async () => {
  const h = await inChat({ screen: { width: 760, height: 900 }, width: 717, touch: false, context: { containerDimensions: { maxHeight: 600 } } });
  try {
    await teach(h, 'quicksort');
    await h.frame.locator('.step[data-state="now"] .acts [data-primary]').click();
    turnsDown(h, 'inline');
    await h.frame.locator('#settings-btn').click();
    await h.frame.locator('label.seg', { hasText: 'The whole lesson' }).click();
    await until(() => h.seen.modes, (m) => m.length === 1, 'the request');
    // The choice goes back to one step at a time, and the line is still there once it has.
    await until(() => h.frame.evaluate(() => document.querySelector('input[name="view"]:checked').value), (v) => v === 'steps', 'the choice undone');
    await settled(h);
    const said = await saidUnder(h, '#show-row .seg:has([value="whole"])', 'from the settings');
    const next = await onScreen(h, '#settings fieldset:not(#show-row) .seg');
    assert.ok(next.top >= said.bottom, `the line is above the next row of the settings: ${JSON.stringify({ said, next })}`);
    if (SHOTS) await h.tab.locator('#f').screenshot({ path: join(SHOTS, 'fix-frame-refused-whole.png') });
    await h.frame.locator('.step[data-state="now"] .acts [data-primary]').click();
    assert.equal(await at(h.frame), 'step-run');
    assert.ok(await gone(h), 'the line goes with the step');
    // In full screen the lesson shows whole without asking the host: a line about an earlier request goes with the choice.
    h.setContext({ displayMode: 'fullscreen' });
    await until(() => h.frame.evaluate(() => document.documentElement.dataset.display), (d) => d === 'fullscreen', 'full screen');
    turnsDown(h, 'fullscreen');
    await h.frame.locator('#full-btn').click();
    await until(() => h.seen.modes, (m) => m.length === 2, 'the request to go back');
    await saidUnder(h, '#full-btn', 'from full screen');
    await h.frame.locator('label.seg', { hasText: 'The whole lesson' }).click();
    await until(() => h.frame.locator('.step[data-state="now"]').count(), (n) => n > 1, 'the whole lesson');
    assert.ok(await gone(h), 'the line goes with a new choice');
    assert.equal(h.seen.modes.length, 2, 'the host is not asked again');
    // There it goes when the student goes to another step from the outline.
    await h.frame.locator('#full-btn').click();
    await saidUnder(h, '#full-btn', 'from the whole lesson');
    await h.frame.locator('#chips .chip').nth(3).click();
    assert.ok(await gone(h), 'the line goes with a step picked in the outline');
    assert.deepEqual(errors(h), []);
  } finally {
    await h.tab.close();
  }
});

// Under 600px the step bar sticks to the top of the view, and its button can be pressed from anywhere in a card.
const STUCK = [
  { where: 'in a 420px side panel', shot: 'fix-frame-refused-panel', shown: 'fullscreen', start: () => fullScreen({ screen: { width: 420, height: 800 }, touch: false }) },
  { where: "in full screen on a phone, under Claude's header and message box", shot: 'fix-frame-refused-phone', shown: 'fullscreen', start: () => fullScreen({ insets: CLAUDE_BARS }) },
  { where: 'in a chat on a phone that caps the view', shown: 'inline', start: () => inChat({ context: { containerDimensions: { maxHeight: 600 } } }) },
];
for (const { where, shot, shown, start } of STUCK) {
  test(`${where}, a request turned down from the step bar with the card scrolled to its foot says so under the button, and the next card opens clear of the bar`, { timeout: 60000 }, async () => {
    const h = await start();
    try {
      await teach(h, 'quicksort');
      while ((await at(h.frame)) !== 'step-run') await tap(h, ['main']);
      await h.frame.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await settled(h);
      turnsDown(h, shown);
      const parts = async () => ({ button: await onScreen(h, '#full-btn'), bar: await onScreen(h, '#bar'), acts: await onScreen(h, '.step[data-state="now"] .acts') });
      const before = await parts();
      await pressHere(h, '#full-btn');
      await until(() => h.seen.modes, (m) => m.length === 1, 'the request');
      await saidUnder(h, '#full-btn', where);
      if (shot) await snap(h, shot);
      // The button stays under the finger, and the card moves down as the bar grows: what was just under the bar still is.
      const after = await parts();
      assert.equal(after.button.top, before.button.top, 'the button has not moved');
      assert.ok(Math.abs(after.acts.top - before.acts.top - (after.bar.bottom - before.bar.bottom)) <= 1, `the card moves as far as the bar grows: ${JSON.stringify({ before, after })}`);
      // On to the next card: the line goes, and the card opens clear of the bar.
      await pressHere(h, '#onward');
      assert.equal(await at(h.frame), 'step-check');
      assert.ok(await gone(h), 'the line goes with the step');
      const [bar, head] = [await onScreen(h, '#bar'), await onScreen(h, '.step[data-state="now"] .cell-h')];
      assert.ok(wholly(h, head, bar.bottom, h.screen.height - (h.insets?.bottom ?? 0)), `the next card's heading is clear of the bar: ${JSON.stringify({ bar, head })}`);
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  });
}

test('in full screen on a phone, a request turned down on the 3D steps leaves the step in play in sight under the model', { timeout: 60000 }, async () => {
  const h = await fullScreen({ insets: CLAUDE_BARS });
  try {
    await teach(h, 'balisong-y2k');
    while ((await at(h.frame)) !== 'step-how') await tap(h, ['main']);
    await tap(h, ['main']); // step 2, right under the stuck model
    const under = async (when) => {
      const [model, step] = [await onScreen(h, '#step-how .steps-rig'), await onScreen(h, '#step-how .step-list button[aria-current="step"]')];
      assert.ok(step.top >= model.bottom - 1, `the model covers none of the step in play, ${when}: ${JSON.stringify({ model, step })}`);
    };
    await under('before');
    turnsDown(h, 'fullscreen');
    await pressHere(h, '#full-btn');
    await until(() => h.seen.modes, (m) => m.length === 1, 'the request');
    await saidUnder(h, '#full-btn', 'on the 3D steps');
    await under('with the line in the bar');
    assert.deepEqual(errors(h), []);
  } finally {
    await h.tab.close();
  }
});

test('a request the host turns down after the student has gone on to the next step says nothing there', { timeout: 60000 }, async () => {
  const h = await inChat({ screen: { width: 760, height: 900 }, width: 717, touch: false, context: { containerDimensions: { maxHeight: 600 } } });
  try {
    await teach(h, 'quicksort');
    while ((await at(h.frame)) !== 'step-run') await h.frame.locator('.step[data-state="now"] .acts [data-primary]').click();
    let answer;
    h.bridge.onrequestdisplaymode = ({ mode }) => {
      h.seen.modes.push(mode);
      return new Promise((done) => (answer = () => done({ mode: 'inline' })));
    };
    await until(() => h.frame.locator('#room').isVisible(), Boolean, 'the line on the run');
    await h.frame.locator('#room-btn').click();
    await until(() => h.seen.modes, (m) => m.length === 1, 'the request');
    await h.frame.locator('.step[data-state="now"] .acts [data-primary]').click();
    assert.equal(await at(h.frame), 'step-check');
    await settled(h);
    const top = await h.frame.evaluate(() => scrollY);
    answer();
    await settled(h);
    assert.ok(await gone(h), 'no line on the next card');
    assert.equal(await h.frame.evaluate(() => scrollY), top, 'the next card has not moved');
    assert.deepEqual(errors(h), []);
  } finally {
    await h.tab.close();
  }
});

test("in full screen on a phone, Back to the chat under a sent message, turned down, says so above Claude's message box, and the next message starts without it", { timeout: 60000 }, async () => {
  const h = await fullScreen({ insets: CLAUDE_BARS });
  try {
    await teach(h, 'quicksort');
    while ((await at(h.frame)) !== 'step-check') await tap(h, ['skip', 'main']);
    // A right answer the student wasn't sure of, explained: the tutor can check the reason, from the foot of the card.
    const card = h.frame.locator('.step[data-state="now"]');
    await card.locator('.opt').first().click();
    await card.locator('[data-sure="guess"]').click();
    await card.locator('.explain').fill('The last number is the biggest, so nothing goes past it.');
    await tap(h, ['main']);
    await tap(h, ['text:Ask the tutor to check it']);
    await until(() => h.frame.locator('#tutor-back').isVisible(), Boolean, 'the way back to the chat');
    turnsDown(h, 'fullscreen');
    await thumb(h, '#tutor-back');
    await until(() => h.seen.modes, (m) => m.length === 1, 'the request');
    await saidUnder(h, '#tutor-back', 'from under the message');
    await snap(h, 'fix-frame-refused-asked');
    // Sent again: what the box says is about this message.
    await tap(h, ['text:Ask the tutor to check it']);
    await until(() => h.seen.messages, (m) => m.length === 2, 'the second message');
    await until(() => h.frame.locator('#tutor-back').isVisible(), Boolean, 'the way back again');
    assert.ok(await gone(h), 'the line about the last request is gone');
    assert.deepEqual(errors(h), []);
  } finally {
    await h.tab.close();
  }
});

test('a request turned down on a review card leaves the lesson working: Try again from the recap opens the card afresh, and a lesson that comes again opens', { timeout: 90000 }, async () => {
  const h = await fullScreen({ insets: CLAUDE_BARS });
  try {
    await teach(h, 'quicksort');
    while (!/-review$/.test(await at(h.frame))) await tap(h, ['skip', 'main', 'onward']);
    const review = await at(h.frame);
    await h.frame.locator('.step[data-state="now"] .ask').click();
    await h.frame.locator('.step[data-state="now"] .ask-list button').first().click();
    await until(() => h.frame.locator('#tutor-back').isVisible(), Boolean, 'the way back to the chat');
    turnsDown(h, 'fullscreen');
    await pressHere(h, '#tutor-back');
    await until(() => h.seen.modes, (m) => m.length === 1, 'the request');
    await saidUnder(h, '#tutor-back', 'on the review card');
    while ((await at(h.frame)) !== 'step-recap') await tap(h, ['skip', 'main', 'onward']);
    // Try again puts a fresh card in the old one's place.
    await tap(h, ['text:Try again']);
    assert.equal(await at(h.frame), review);
    const [bar, head] = [await onScreen(h, '#bar'), await onScreen(h, '.step[data-state="now"] .cell-h')];
    assert.ok(wholly(h, head, bar.bottom), `the fresh card opens with its heading on the screen: ${JSON.stringify({ bar, head })}`);
    assert.deepEqual(errors(h), []);
    await teach(h, 'balisong-y2k');
    assert.equal(await at(h.frame), 'step-goal');
    assert.deepEqual(errors(h), []);
  } finally {
    await h.tab.close();
  }
});

// ---- phone-12: in full screen on a phone, the way back to the answer ------------------------------------------

test('in full screen on a phone, a question sent to the chat says the answer is there and offers the way back to it; beside the chat it does not', { timeout: 60000 }, async () => {
  const h = await fullScreen({ insets: CLAUDE_BARS });
  try {
    await teach(h, 'quicksort');
    await tap(h, ['main']);
    await h.frame.locator('.step[data-state="now"] .ask').click();
    await h.frame.locator('.step[data-state="now"] .ask-list button').first().click();
    await until(() => h.seen.messages, (m) => m.length === 1, 'the question in the chat');
    const tutor = h.frame.locator('#tutor');
    await until(() => tutor.locator('#tutor-note').textContent(), (t) => /^Claude answers in the chat/.test(t), 'where the answer is');
    const back = tutor.getByRole('button', { name: 'Back to the chat' });
    assert.ok(await back.isVisible(), 'a button back to the chat');
    await snap(h, 'fix-frame-asked');
    await back.click();
    await until(() => h.seen.modes, (m) => m.at(-1) === 'inline', 'the request to go back to the chat');
    // Back in the chat once the host's answer is in (and nothing is still on its way when the tab closes).
    await until(() => h.frame.evaluate(() => document.documentElement.dataset.display), (d) => d === 'inline', 'the lesson back in the chat');
    assert.deepEqual(errors(h), []);
  } finally {
    await h.tab.close();
  }
  // Beside the chat (a side panel on a computer), the chat is in sight: the note says to check it, as before.
  const side = await openHost(CAPS, { displayMode: 'fullscreen', availableDisplayModes: BOTH, platform: 'web', deviceCapabilities: { touch: false, hover: true }, containerDimensions: { width: 420, height: 900 } }, { width: 420 });
  try {
    side.tab.setDefaultTimeout(15000);
    await side.tab.route(/cdn\.jsdelivr\.net/, (route) => route.abort());
    await teach({ ...side, full: true }, 'quicksort');
    await side.frame.locator('.step[data-state="now"] .acts [data-primary]').click();
    await side.frame.locator('.step[data-state="now"] .ask').click();
    await side.frame.locator('.step[data-state="now"] .ask-list button').first().click();
    await until(() => side.frame.locator('#tutor-note').textContent(), (t) => /^Check the chat/.test(t), 'the note');
    assert.ok(await side.frame.locator('#tutor').getByRole('button', { name: 'Back to the chat' }).isHidden());
  } finally {
    await side.tab.close();
  }
});
