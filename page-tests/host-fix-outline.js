// node --test page-tests/host-fix-outline.js
//
// The outline of steps and the rail, as the walk of the merged page asked: always whole and never a sliver, whatever is
// open beside them; neither scrolls inside itself, and the ends that say how many more steps there are open Contents at
// those steps (in the outline, they show them); the outline is beside the card only where both have their room, and
// Contents takes the card's place elsewhere; they keep out of the way of the card, the run and the settings; and a step
// pressed in them opens, though the frame changes height under the press.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { useHost, results, client, load, openHost as open, until, now, press, onward, opened, at, setWidth, steady, innerScrolls, shoot, SHOTS } from './harness.js';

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
// Claude's own colours, as it passes them to a view, and the colour of the chat behind the frame.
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
const frameHeight = async (tab) => (await tab.locator('#f').boundingBox()).height;
// What the student sees of the frame on the screen as it is now, scrolled where it is (shoot starts at the frame's
// top), saved when SHOTS names a folder.
async function snap(tab, name) {
  if (!SHOTS) return;
  const box = await tab.locator('#f').boundingBox();
  const top = Math.max(0, box.y);
  const bottom = Math.min(box.y + box.height, tab.viewportSize().height);
  await tab.screenshot({ path: join(SHOTS, `${name}.png`), clip: { x: box.x, y: top, width: Math.min(box.width, tab.viewportSize().width - box.x), height: bottom - top } });
}

// The steps as the student sees them. mode: 'side', the outline, 'strip', the rail, or null on a phone. box, button, card,
// contents, settings: where they are in the frame's view (null where not shown). current: the row of the step you are on,
// in Contents where that shows, else down the side, and whether it shows whole: inside its box and the frame's view.
// chips: the steps down the side, and more: what their cut ends say. rows: those of Contents, drawn whether it shows or not,
// each with its mark, 'none' for no mark.
const outline = (frame) =>
  frame.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    const shows = (e) => Boolean(e) && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    const rect = (e) => {
      if (!shows(e)) return null;
      const r = e.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    };
    const list = shows($('step-map')) ? $('step-map') : $('ol-box');
    const here = list.querySelector('[aria-current="step"]');
    const whole = (e) => {
      if (!shows(e)) return false;
      const [r, b] = [e, list].map((x) => x.getBoundingClientRect());
      return r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5 && r.top >= -0.5 && r.bottom <= innerHeight + 0.5;
    };
    return {
      mode: $('nb').dataset.outline ?? null,
      open: $('map-btn').getAttribute('aria-expanded') === 'true',
      box: rect($('ol-box')),
      button: rect($('map-btn')),
      card: rect(document.querySelector('.step[data-state="now"] .cell')),
      contents: rect($('step-map')),
      settings: rect($('settings')),
      current: here ? { whole: whole(here), rect: rect(here) } : null,
      chips: [...document.querySelectorAll('#chips .chip')].map((c) => ({ n: c.querySelector('.n').textContent, shown: shows(c), here: c.getAttribute('aria-current') === 'step' })),
      more: [...document.querySelectorAll('#ol-box .more')].filter(shows).map((m) => ({ text: m.querySelector('.n').textContent, label: m.getAttribute('aria-label') })),
      rows: [...document.querySelectorAll('#map-list .map-row')].map((b) => ({
        here: b.getAttribute('aria-current') === 'step',
        mark: b.querySelector('.disc')?.classList[1] ?? 'none',
        summary: shows(b.querySelector('.s')) ? b.querySelector('.s').textContent : null,
      })),
    };
  });
const toggle = (frame) => frame.locator('#map-btn');
// To step k (0 is the goal), as a student would: by its row down the side, or where that is cut short of it, from Contents,
// or from the end of the outline, pressed until it shows.
async function goTo(frame, k) {
  await steady(frame);
  const chip = frame.locator('#chips .chip').nth(k);
  const { mode, contents } = await outline(frame);
  while (mode === 'side' && !(await chip.isVisible())) {
    const { chips } = await outline(frame);
    await frame.locator(k < chips.findIndex((c) => c.shown) ? '#more-up' : '#more-down').click();
  }
  if (await chip.isVisible()) return chip.click();
  if (!contents) await frame.locator(mode ? '#map-btn' : '#segs').click();
  await frame.locator('#map-list .map-row').nth(k).click();
}
// Where a part of the page is on the screen, and whether it shows whole there: inside the frame's view, clear of what
// sticks at its ends (the head, and the foot of the card or the panel it is in), and on the screen.
async function onScreen(tab, part) {
  const f = await tab.locator('#f').boundingBox();
  const r = await part.evaluate((e) => {
    const b = e.getBoundingClientRect();
    const [head, foot] = [document.querySelector('#head.stuck'), e.closest('.cell, .panel')?.querySelector(':scope > .acts.stuck')];
    const from = head && !head.contains(e) ? head.getBoundingClientRect().bottom : 0;
    const to = foot && !foot.contains(e) ? foot.getBoundingClientRect().top : innerHeight;
    return { left: b.left, top: b.top, right: b.right, bottom: b.bottom, clear: b.height > 0 && b.top >= from - 0.5 && b.bottom <= to + 0.5 };
  });
  return { x: f.x + (r.left + r.right) / 2, y: f.y + (r.top + r.bottom) / 2, whole: r.clear && f.y + r.top >= 0 && f.y + r.bottom <= tab.viewportSize().height };
}
// A tap on a part of the page where it is on the screen (a click, with a mouse), as a student would: nothing scrolls to
// reach it, so it has to show whole first.
async function tap(tab, part, touch) {
  await steady(tab.frames().at(-1));
  const p = await onScreen(tab, part);
  assert.ok(p.whole, `it shows whole, to tap: ${JSON.stringify(p)}`);
  if (touch) await tab.touchscreen.tap(p.x, p.y);
  else await tab.mouse.click(p.x, p.y);
}
// The steps the cut ends count: past the last that shows down the side (below), or before the first (above).
const counted = async (frame) => {
  const chips = (await outline(frame)).chips;
  const first = chips.findIndex((c) => c.shown);
  const last = chips.findLastIndex((c) => c.shown);
  return { above: chips.map((_, k) => k).slice(0, first), below: chips.map((_, k) => k).slice(last + 1) };
};
// Waits until the chat has made the frame as tall as the page, and no taller, or as its cap lets it be.
const fits = (frame, cap = Infinity) => until(() => frame.evaluate(() => [document.documentElement.getBoundingClientRect().height, innerHeight]), ([page, view]) => Math.abs(view - Math.min(page, cap)) <= 1, 'the frame to fit the page');
// The rows of Contents that show whole, once the frame fits it, and the one the keyboard is on.
async function rowsInView(tab, frame, cap = Infinity) {
  await fits(frame, cap);
  await steady(frame); // the row they are on is brought into view again once the frame has its height
  const rows = frame.locator('#map-list .map-row');
  const whole = [];
  for (let k = 0; k < (await rows.count()); k++) if ((await onScreen(tab, rows.nth(k))).whole) whole.push(k);
  return { whole, focus: await frame.evaluate(() => [...document.querySelectorAll('#map-list .map-row')].indexOf(document.activeElement)) };
}

// The whole lesson on one page. Each step's mark ('here' for the step you are on, else how it went: 'done', a result, or
// 'none'), and the step you are on: its place in the rows (0 is the goal).
const marksOf = async (frame) => (await outline(frame)).rows.map((r) => (r.here ? 'here' : r.mark));
const hereIn = async (frame) => (await marksOf(frame)).indexOf('here');
// Step 3's question: the option that is right, and one that isn't.
const inStep3 = (is) => {
  const { answer } = results.quicksort.args.lesson.blocks[2].questions[0];
  return is === 'right' ? answer : answer === 0 ? 1 : 0;
};
// A lesson with every card open where it can be: in full screen, and in a chat that has none.
const teachWhole = (bridge, name = 'quicksort') => bridge.sendToolResult(withLesson(name, { ...results[name].result.structuredContent.lesson, pace: 'page' }));
const topOf = (frame, id) => frame.evaluate((sel) => document.querySelector(sel).getBoundingClientRect().top, `#step-${id}`);
// Turns the wheel over the lesson, in the middle of the window, by this much, and waits for it to scroll: where() changes.
async function wheel(tab, by, where) {
  const box = await tab.locator('#f').boundingBox();
  const { width, height } = tab.viewportSize();
  await tab.mouse.move(Math.min(box.x + box.width, width) - 100, height / 2);
  const was = await where();
  await tab.mouse.wheel(0, by);
  await until(where, (now) => now !== was, 'the page to scroll');
}
// To a card, about 100px down the screen: down() is how far down it is now.
async function wheelTo(tab, down) {
  for (let y = await down(); Math.abs(y - 100) > 50; y = await down()) await wheel(tab, Math.max(-400, Math.min(400, y - 100)), down);
}
const wheelToCard = (tab, frame, id) => wheelTo(tab, () => topOf(frame, id));
// Where a card comes to rest once it is up, in full screen: as far under the head, which sticks to the top over the whole
// lesson, as at the page's top.
const restOf = (frame) => frame.evaluate(() => document.getElementById('head').getBoundingClientRect().bottom + 16);
// Back up to the page's own top, in full screen.
async function wheelToTop(tab, frame) {
  const y = () => frame.evaluate(() => scrollY);
  while ((await y()) > 0) await wheel(tab, -400, y);
}
// Time goes on this much for the page, all at once: how long the student stays on a card is read off its clock.
const goBy = (frame, ms) =>
  frame.evaluate((by) => {
    if (window.ahead === undefined) {
      window.ahead = 0;
      const now = performance.now.bind(performance);
      performance.now = () => now() + window.ahead;
    }
    window.ahead += by;
  }, ms);
// Two frames drawn: what a press or a new size brings has shown.
const drawnTwice = (frame) => frame.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn))));
// Whether a press in the middle of a part of the page is on it: it shows there.
const pressable = (part) =>
  part.evaluate((e) => {
    const r = e.getBoundingClientRect();
    return e.contains(document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2));
  });
// The mouse held down on a part of the page while change(1), change(2) and change(3) are made, each one drawn, and then
// let go. Gives how far the part moved under it (null: it no longer shows).
async function holdThrough(tab, frame, part, change) {
  assert.ok(await pressable(part), 'it shows where the mouse presses it');
  const p = await onScreen(tab, part);
  await tab.mouse.move(p.x, p.y);
  await tab.mouse.down();
  for (const k of [1, 2, 3]) {
    await change(k);
    await drawnTwice(frame);
  }
  const moved = (await part.isVisible()) ? Math.round((await onScreen(tab, part)).y - p.y) : null;
  await tab.mouse.up();
  await drawnTwice(frame);
  return moved;
}
// The step you are on, by its place in the outline (0 is the goal), whichever way the outline shows.
const stepOn = (frame) => frame.evaluate(() => [...document.querySelectorAll('#chips .chip')].findIndex((c) => c.getAttribute('aria-current') === 'step'));

// The pixels of a PNG as Chromium saves a screenshot (8 bits a channel, RGB or RGBA, not interlaced): at(x, y) is its
// [r, g, b].
function pixels(png) {
  let width, height, channels;
  const data = [];
  for (let k = 8; k < png.length; k += 12 + png.readUInt32BE(k)) {
    const type = png.toString('latin1', k + 4, k + 8);
    const body = png.subarray(k + 8, k + 8 + png.readUInt32BE(k));
    if (type === 'IHDR') [width, height, channels] = [body.readUInt32BE(0), body.readUInt32BE(4), { 2: 3, 6: 4 }[body[9]]];
    if (type === 'IDAT') data.push(body);
  }
  const raw = inflateSync(Buffer.concat(data));
  const stride = width * channels;
  const out = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? out[y * stride + x - channels] : 0;
      const b = y > 0 ? out[(y - 1) * stride + x] : 0;
      const c = x >= channels && y > 0 ? out[(y - 1) * stride + x - channels] : 0;
      const p = a + b - c;
      const paeth = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c;
      out[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + [0, a, b, (a + b) >> 1, paeth][filter]) & 255;
    }
  }
  return { at: (x, y) => [...out.subarray((y * width + x) * channels, (y * width + x) * channels + 3)] };
}
// The colour most of a part of a screenshot has, channel by channel (the page's grid lines are thin).
function colourOf(shot, [x0, x1], [y0, y1]) {
  const all = [];
  for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) all.push(shot.at(x, y));
  return [0, 1, 2].map((c) => all.map((p) => p[c]).sort((a, b) => a - b)[all.length >> 1]);
}
const rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
const near = (a, b, by) => a.every((v, c) => Math.abs(v - b[c]) <= by);

// The height the page last asked for, once it is what shows needs and no more: the open card, or the panel in its place, or
// the steps beside a shorter one.
const fitted = (frame, seen) =>
  until(
    async () => ({
      asked: seen.sizes.at(-1),
      needs: await frame.evaluate(() => {
        const parts = [document.querySelector('.step[data-state="now"]'), ...['next', 'step-map', 'settings', 'ol-box'].map((id) => document.getElementById(id))].filter((e) => e.getClientRects().length);
        return Math.ceil(Math.max(...parts.map((e) => e.getBoundingClientRect().bottom)) + scrollY + parseFloat(getComputedStyle(document.getElementById('nb')).paddingBottom));
      }),
    }),
    ({ asked, needs }) => Math.abs(asked - needs) <= 2,
    'the frame to be as tall as what shows needs, and no taller',
  );

// The longest lesson there can be: python-basics with more notes in place of its code blocks (which would fetch Python
// from the internet) and two of its problems asked twice. 12 steps, and a review card for each of its 10 questions and
// problems once they are skipped: 15 rows, with the goal, the review in one of them, and the recap.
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
// The long lesson open in the frame with every question and problem skipped, so each comes back on a review card, and
// the student on the first of them.
async function skipThrough(bridge, frame, { args, taught, lesson }) {
  await bridge.sendToolInput({ arguments: args });
  await bridge.sendToolResult(taught);
  await opened(frame);
  await press(frame);
  const blocks = lesson.blocks;
  for (const b of blocks.filter((x) => x.type === 'quiz' || x.type === 'practice')) {
    await goTo(frame, blocks.indexOf(b) + 1);
    for (const _ of b.questions ?? b.problems) await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
  }
  await goTo(frame, blocks.length);
  await now(frame).getByRole('button', { name: 'Skip the cards' }).click();
  assert.match(await at(frame), /-review$/);
}

test('with the settings and About this view open, the steps down the side keep their room: their button and the step you are on show, beside the chat and in it', { timeout: 120000 }, async () => {
  const where = [
    ['a side panel 620px by 700', FILLED, 620, { width: 620, height: 700 }],
    ['full screen 1200px by 800', FILLED, 1200, { width: 1200, height: 800 }],
    ['the chat at 760px under a 600px cap', { ...INLINE, containerDimensions: { maxHeight: 600 } }, 760, null],
  ];
  for (const [what, context, width, size] of where) {
    const host = await openHost(CAPS, { ...context, ...CLAUDE.dark.context }, { width });
    const { tab, frame, bridge, seen } = host;
    try {
      if (size) await windowed(host, size);
      await teach(bridge, 'quicksort');
      await opened(frame);
      await press(frame);
      const closed = await outline(frame);
      await frame.locator('#settings-btn').click();
      await frame.locator('#about > summary').click();
      await until(() => frame.locator('#about-list dt').count(), (n) => n > 10, 'the rows of About this view');
      if (!size) await until(() => frameHeight(tab), (h) => h === 600, 'the frame to be as tall as the cap');
      // At the page's top, and where the view has a height of its own, at the foot of About this view: they stay in view
      // there. (In the chat, which scrolls the page itself, nothing does.)
      for (const place of size ? ['top', 'foot'] : ['top']) {
        await frame.evaluate((foot) => scrollTo(0, foot ? document.documentElement.scrollHeight : 0), place === 'foot');
        if (place === 'foot') await until(() => frame.evaluate(() => scrollY), (y) => y > 0, 'the page to scroll');
        const o = await outline(frame);
        const at = `${what}, at the page's ${place}`;
        assert.equal(o.mode, closed.mode, at);
        assert.ok(o.box.height >= closed.box.height - 0.5, `${at}: the box keeps its room (${Math.round(o.box.height)}px, was ${Math.round(closed.box.height)}px)`);
        assert.ok(o.button.top >= o.box.top - 0.5 && o.button.bottom <= o.box.bottom + 0.5 && o.button.top >= 0, `${at}: its button is inside it: ${JSON.stringify({ button: o.button, box: o.box })}`);
        assert.ok(o.current.whole, `${at}: the step you are on shows whole: ${JSON.stringify(o.current)}`);
        assert.ok(o.box.right <= o.settings.left, `${at}: beside the settings`);
      }
      if (what.startsWith('the chat')) {
        await inChat(tab, 'dark');
        await snap(tab, 'fix-outline-about');
      }
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('in the chat under a cap, opening the settings on a step that fits keeps the title row in view and says nothing about room; a step that does not fit says so again once they close', { timeout: 90000 }, async () => {
  for (const cap of [400, 600]) {
    const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context, containerDimensions: { maxHeight: cap } }, { width: 717 });
    try {
      await teach(bridge, 'quicksort');
      await opened(frame);
      await press(frame);
      assert.equal(await at(frame), 'step-idea');
      await until(() => frameHeight(tab), (h) => h > 0 && h <= cap, 'the frame to fit');
      const room = frame.locator('#room');
      assert.equal(await room.isVisible(), false, `${cap}: the note fits`);
      await frame.locator('#settings-btn').click();
      const needs = await frame.evaluate(() => Math.ceil(document.getElementById('settings').getBoundingClientRect().bottom + parseFloat(getComputedStyle(document.getElementById('nb')).paddingBottom)));
      await until(() => frameHeight(tab), (h) => Math.abs(h - Math.min(needs, cap)) <= 1, 'the frame to be as tall as the settings, or as the cap');
      if (cap === 400) assert.ok(needs > cap, `the settings are taller than the cap: ${needs}px`);
      const view = await frame.evaluate(() => ({ y: scrollY, button: document.getElementById('settings-btn').getBoundingClientRect().top, title: document.getElementById('title').getBoundingClientRect().top }));
      assert.equal(await room.isVisible(), false, `${cap}: the step still fits, so no line asks for more room`);
      assert.equal(view.y, 0, `${cap}: the page did not scroll`);
      assert.ok(view.button >= 0 && view.title >= 0, `${cap}: the title row and the settings button are in view: ${JSON.stringify(view)}`);
      if (cap === 600) {
        await inChat(tab, 'dark');
        await shoot(tab, frame, 'fix-outline-settings');
      }
      await frame.locator('#settings-btn').click();
      assert.equal(await room.isVisible(), false, `${cap}: closed, it fits as before`);
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
  // The run is taller than a 500px cap: the line says so in its card, and again once the settings have gone from its place.
  const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context, containerDimensions: { maxHeight: 500 } }, { width: 717 });
  try {
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    await press(frame);
    assert.equal(await at(frame), 'step-run');
    const room = frame.locator('#room');
    await until(() => room.isVisible(), Boolean, 'the line for a step that needs more room');
    await frame.locator('#settings-btn').click();
    await until(() => frame.locator('#settings').isVisible(), Boolean, 'the settings');
    assert.equal(await room.isVisible(), false, 'the line is the run’s, not theirs');
    await frame.locator('#settings-btn').click();
    assert.equal(await room.isVisible(), true, 'the run still needs more room');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('one layer at a time: the settings and Contents each take the card’s place, and the one opened closes the other; the outline beside the card stays', { timeout: 90000 }, async () => {
  // In the rail's place on a phone, the bar opens Contents.
  for (const [context, width, touch, opener] of [[INLINE, 717, false, '#map-btn'], [{ ...INLINE, platform: 'mobile' }, 390, true, '#segs']]) {
    const { tab, frame, bridge, seen } = await openHost(CAPS, { ...context, ...CLAUDE.dark.context }, { width, touch });
    try {
      await teach(bridge, 'quicksort');
      await opened(frame);
      await press(frame);
      await steady(frame);
      const { card, mode } = await outline(frame);
      const lit = () => frame.evaluate((ids) => ids.map((id) => document.querySelector(id).getAttribute('aria-expanded')), [opener, '#settings-btn']);
      const shows = async (part, what) => {
        await steady(frame);
        const o = await outline(frame);
        assert.deepEqual([o.contents, o.settings, o.card].map(Boolean), ['contents', 'settings', 'card'].map((p) => p === part), `${width}px, ${what}`);
        for (const edge of ['left', 'top', 'right']) assert.ok(Math.abs(o[part][edge] - card[edge]) < 1, `${width}px, ${what}: in the card's place`);
        assert.equal(o.mode, mode);
        assert.deepEqual(await lit(), [String(part === 'contents'), String(part === 'settings')], `${width}px, ${what}: the button of what is open is lit`);
      };
      await frame.locator(opener).click();
      await shows('contents', 'Contents opened');
      await frame.locator('#settings-btn').click();
      await shows('settings', 'the settings close Contents');
      await frame.locator(opener).click();
      await shows('contents', 'and Contents the settings');
      await frame.locator(opener).click();
      await shows('card', 'closed by its button, the card is back');
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
  // Beside the card the outline is in the place of nothing: the settings leave it open, and the choice as it was.
  const host = await openHost(CAPS, { ...FILLED, ...CLAUDE.dark.context }, { width: 1200 });
  const { tab, frame, bridge, seen } = host;
  try {
    await windowed(host, { width: 1200, height: 800 });
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    assert.equal((await outline(frame)).mode, 'side');
    await frame.locator('#settings-btn').click();
    const o = await outline(frame);
    assert.deepEqual([o.mode, Boolean(o.settings)], ['side', true]);
    await frame.locator('#settings-btn').click();
    await press(frame);
    assert.equal((await outline(frame)).mode, 'side', 'still open on the next step');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('in a narrow side panel a step shorter than the panel fits it, with no scrollbar', { timeout: 90000 }, async () => {
  for (const width of [320, 400, 599]) {
    const host = await openHost(CAPS, { ...FILLED, ...CLAUDE.dark.context }, { width });
    const { tab, frame, bridge, seen } = host;
    try {
      await windowed(host, { width, height: 700 });
      await teach(bridge, 'quicksort');
      await opened(frame);
      await press(frame);
      assert.equal(await at(frame), 'step-idea');
      const fits = await frame.evaluate(() => ({ page: document.documentElement.scrollHeight, view: innerHeight, bar: innerWidth - document.documentElement.clientWidth, card: document.querySelector('.step[data-state="now"]').getBoundingClientRect().bottom }));
      assert.ok(fits.card < fits.view, `${width}px: the step is shorter than the panel: ${JSON.stringify(fits)}`);
      assert.equal(fits.page, fits.view, `${width}px: the page is as tall as the panel: ${JSON.stringify(fits)}`);
      assert.equal(fits.bar, 0, `${width}px: no scrollbar`);
      if (width === 400) {
        await inChat(tab, 'dark');
        await snap(tab, 'fix-outline-panel');
      }
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('while the run plays the outline stays put: a press on a row or on its button works, the keyboard stays on a row, the rows an end showed stay there; the run stops when its step is left', { timeout: 120000 }, async () => {
  const host = await openHost(CAPS, { ...FILLED, ...CLAUDE.dark.context }, { width: 1200 });
  const { tab, frame, bridge, seen } = host;
  try {
    // A short window, so the outline has no room for every row.
    await windowed(host, { width: 1200, height: 420 });
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    assert.equal((await outline(frame)).mode, 'side');
    await goTo(frame, 2);
    assert.equal(await at(frame), 'step-run');
    const moves = () => frame.evaluate(() => Number(document.querySelector('#step-run .algo-controls .count').textContent.match(/Move (\d+)/)[1]));
    // Waits for the run to make n more moves.
    const after = async (n) => {
      const from = await moves();
      await until(moves, (k) => k >= from + n, `${n} more moves of the run`);
    };
    await frame.evaluate(() => {
      // What is drawn again in the outline while the run plays.
      window.drawn = 0;
      const seen = new MutationObserver((list) => (window.drawn += list.length));
      for (const id of ['map-list', 'chips', 'seg-track', 'map-btn']) seen.observe(document.getElementById(id), { childList: true, subtree: true, characterData: true });
    });
    await now(frame).getByRole('button', { name: 'Play', exact: true }).click();
    await after(3);
    assert.equal(await frame.evaluate(() => window.drawn), 0, 'nothing in the outline is drawn again while the run plays');

    // The keyboard on a row stays there.
    const rows = frame.locator('#chips .chip');
    const on = () => frame.evaluate(() => [...document.querySelectorAll('#chips .chip')].indexOf(document.activeElement));
    await rows.nth(1).focus();
    await after(2);
    assert.equal(await on(), 1, 'the keyboard is still on the row');
    // The end shows the rows it counts, and they stay, with the keyboard on the first of them.
    const { below } = await counted(frame);
    assert.ok(below.length > 0, 'a window this short has no room for every row');
    await frame.locator('#more-down').click();
    const shown = async () => (await outline(frame)).chips.flatMap((c, k) => (c.shown ? [k] : []));
    const end = await shown();
    assert.ok(end.includes(below[0]) && (await on()) === below[0], `the rows it counts: ${JSON.stringify({ below, end })}`);
    await after(2);
    assert.deepEqual([await shown(), await on()], [end, below[0]], 'the rows stay where the student has them');

    // A press held on the outline's button while moves go by still folds it, and one on it again opens it.
    const hold = async (locator) => {
      const b = await locator.boundingBox();
      await tab.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await tab.mouse.down();
      await after(1);
      await tab.mouse.up();
    };
    await hold(toggle(frame));
    assert.equal((await outline(frame)).mode, 'strip', 'folded by a press held through a move');
    await hold(toggle(frame));
    assert.equal((await outline(frame)).mode, 'side', 'and open again');
    // A press held on a row opens its step.
    if (!(await rows.nth(1).isVisible())) await frame.locator('#more-up').click();
    await hold(rows.nth(1));
    assert.equal(await at(frame), 'step-idea', 'the row held through a move opens its step');
    // Left, the run stops where it was.
    assert.equal(await frame.locator('#step-run .acts .sec button').textContent(), 'Play', 'the run stopped when its step was left');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('whether the outline opens beside the card, and where the column is, do not change with the frame’s scrollbar from step to step', { timeout: 120000 }, async () => {
  const host = await openHost(CAPS, { ...FILLED, ...CLAUDE.dark.context }, { width: 1200 });
  const { tab, frame, bridge, seen } = host;
  try {
    await windowed(host, { width: 1280, height: 700 });
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    assert.equal((await outline(frame)).mode, 'side');
    // Steps 1 and 3 are shorter than the window; the run, step 2, is taller (the frame's scrollbar shows).
    const walk = async () => {
      const seenAt = [];
      for (const k of [1, 2, 3]) {
        await goTo(frame, k);
        const o = await outline(frame);
        const bar = await frame.evaluate(() => innerWidth - document.documentElement.clientWidth);
        seenAt.push({ k, mode: o.mode, left: Math.round(o.card.left * 2) / 2, card: Math.round(o.card.width * 2) / 2, bar });
      }
      return seenAt;
    };
    // The page leaves the scrollbar its room on every step, so the column stays where it is, and as wide. Gives the card's
    // place.
    const steady = async (width, mode) => {
      await setWidth(tab, frame, width);
      const steps = await walk();
      const what = `${width}px, ${mode}: ${JSON.stringify(steps)}`;
      assert.ok(steps.some((s) => s.bar > 0) && steps.some((s) => s.bar === 0), `the run makes the page scroll: ${what}`);
      assert.deepEqual(steps.map((s) => s.mode), steps.map(() => mode), `the outline is the same on every step: ${what}`);
      if (mode === 'side') assert.ok(steps.every((s) => s.card >= 520), `520px for the card: ${what}`);
      assert.deepEqual(steps.map((s) => [s.left, s.card]), steps.map(() => [steps[0].left, steps[0].card]), `the card is in the same place on every step, and as wide: ${what}`);
      return [steps[0].left, steps[0].card];
    };
    for (const width of [640, 755, 922, 1049]) await steady(width, 'strip');
    const open = [];
    for (const width of [1050, 1064, 1066, 1200, 1280]) open.push(await steady(width, 'side'));
    // Folded, the card stays where it was beside the open outline.
    await toggle(frame).click();
    const folded = [];
    for (const width of [1050, 1064, 1066, 1200, 1280]) folded.push(await steady(width, 'strip'));
    assert.deepEqual(folded, open);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('in full screen a step shorter than the frame has the page’s own colour out to its right edge, in the style with a page of its own and in a mode the chat is not in', { timeout: 120000 }, async () => {
  for (const [look, pick] of [['light', 'Paper'], ['dark', 'Paper'], ['light', 'Dark'], ['dark', 'Light']]) {
    const host = await openHost(CAPS, { ...FILLED, ...CLAUDE[look].context }, { width: 1280 });
    const { tab, frame, bridge, seen } = host;
    try {
      await windowed(host, { width: 1280, height: 800 });
      await inChat(tab, look);
      await teach(bridge, 'quicksort');
      await opened(frame);
      await press(frame);
      await frame.locator('#settings-btn').click();
      await frame.locator('label.seg', { hasText: pick }).click();
      await frame.locator('#settings-btn').click();
      await frame.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn))));
      const past = await frame.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      assert.equal(past, 0, `${pick} in a ${look} chat: step 1 fits the frame`);
      if (look === 'light' && pick === 'Paper') await snap(tab, 'fix-outline-edge');
      // Right of the column, the last 80px of the frame: the page's colour 20 to 50px from the edge, and in the last
      // 15px, where a scrollbar's kept room would show what is behind the frame: here a colour no page has, as Paper's
      // own is close to the chat's.
      const behind = '#FF00FF';
      await tab.evaluate((bg) => (document.body.style.background = bg), behind);
      const shot = pixels(await tab.screenshot({ clip: { x: 1200, y: 300, width: 80, height: 40 }, scale: 'css' }));
      const inner = colourOf(shot, [30, 60], [0, 40]);
      const edge = colourOf(shot, [65, 80], [0, 40]);
      assert.ok(near(edge, inner, 6), `${pick} in a ${look} chat: the right edge is the page’s colour ${inner}, not ${edge}`);
      assert.ok(!near(edge, rgb(behind), 40), `${pick} in a ${look} chat: not what is behind the frame`);
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('Contents gives the card its place back once the frame has room for the open outline, from the rail and from a phone’s bar; with the outline folded it stays, and its button opens the outline', { timeout: 90000 }, async () => {
  const host = await openHost(CAPS, { ...FILLED, ...CLAUDE.dark.context }, { width: 1200 });
  const { tab, frame, bridge, seen } = host;
  try {
    await windowed(host, { width: 1200, height: 800 });
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    const shows = async () => {
      const o = await outline(frame);
      return [o.mode, o.contents ? 'Contents' : o.card ? 'the card' : null];
    };
    const onStep = () => frame.evaluate(() => document.activeElement.matches('#chips [aria-current="step"]'));
    assert.deepEqual(await shows(), ['side', 'the card']);
    await setWidth(tab, frame, 700);
    await toggle(frame).click();
    assert.deepEqual(await shows(), ['strip', 'Contents']);
    await setWidth(tab, frame, 1200);
    assert.deepEqual(await shows(), ['side', 'the card'], 'every row is beside the card now');
    assert.equal(await onStep(), true, 'the keyboard on the row it was on');
    // From a phone's bar: in the card's place while there is no room beside it, then beside it.
    await setWidth(tab, frame, 480);
    await frame.locator('#segs').click();
    assert.deepEqual(await shows(), [null, 'Contents']);
    await setWidth(tab, frame, 800);
    assert.deepEqual(await shows(), ['strip', 'Contents'], 'no room beside the card at 800px');
    await setWidth(tab, frame, 1200);
    assert.deepEqual(await shows(), ['side', 'the card']);
    // Folded there, the choice is kept as folded: Contents stays, and gives way once the student opens the outline.
    await toggle(frame).click();
    await setWidth(tab, frame, 700);
    await toggle(frame).click();
    await setWidth(tab, frame, 1200);
    assert.deepEqual(await shows(), ['strip', 'Contents'], 'folded, with Contents still open');
    await toggle(frame).click();
    assert.deepEqual(await shows(), ['side', 'the card']);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('one break point at 600px: a phone’s track or the rail shows at any width, and the title stays', { timeout: 90000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context }, { width: 600 });
  try {
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    const shown = () =>
      frame.evaluate(() => {
        const shows = (id) => document.getElementById(id).getClientRects().length > 0;
        return { outline: document.getElementById('nb').dataset.outline ?? null, strip: shows('chips'), segs: shows('segs'), title: shows('title') };
      });
    assert.deepEqual(await shown(), { outline: 'strip', strip: true, segs: false, title: true }, 'at 600px: the rail');
    await setWidth(tab, frame, 599);
    assert.deepEqual(await shown(), { outline: null, strip: false, segs: true, title: true }, 'at 599px: the phone’s track, under the title');
    // A host page zoomed, as a browser zooms it, gives the frame a width between the two.
    for (const zoom of [1.1, 1.25, 1.5]) {
      await tab.evaluate((z) => {
        document.body.style.zoom = String(z);
        document.getElementById('f').style.width = '599.5px';
      }, zoom);
      await frame.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn))));
      const s = await until(shown, (x) => x.strip || x.segs, `zoom ${zoom}: the track or the rail`);
      assert.ok(s.strip !== s.segs && s.title, `zoom ${zoom}: one of them, and the title: ${JSON.stringify(s)}`);
      assert.equal(s.outline, s.strip ? 'strip' : null, `zoom ${zoom}: the page is laid out for what shows`);
    }
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('the outline is beside the card from 1050px, with its full 352px and a 520px card, and a summary on every row, on every step; narrower, its button opens Contents in the card’s place, with every summary too', { timeout: 120000 }, async () => {
  for (const [context, width, height, mode] of [[INLINE, 760, null, 'strip'], [FILLED, 900, 800, 'strip'], [FILLED, 1000, 800, 'strip'], [FILLED, 1049, 800, 'strip'], [FILLED, 1050, 1080, 'side'], [FILLED, 1200, 800, 'side']]) {
    const host = await openHost(CAPS, { ...context, ...CLAUDE.dark.context }, { width });
    const { tab, frame, bridge, seen } = host;
    try {
      if (height) await windowed(host, { width, height });
      await teach(bridge, 'quicksort');
      await opened(frame);
      await press(frame);
      for (const k of [1, 3]) {
        await goTo(frame, k);
        const card = (await outline(frame)).card;
        if (mode === 'strip') await toggle(frame).click();
        const o = await outline(frame);
        const what = `${width}px, step ${k}`;
        assert.equal(o.mode, mode, what);
        assert.deepEqual(await innerScrolls(frame), [], `${what}: every row shows, with nothing to scroll in a box`);
        if (mode === 'side') {
          assert.ok(Math.abs(o.box.width - 352) < 1, `${what}: the outline is 352px wide: ${o.box.width}`);
          assert.ok(card.width >= 520, `${what}: the card is ${card.width}px wide`);
          assert.ok(o.chips.every((c) => c.shown) && o.more.length === 0, what);
          assert.equal(await frame.locator('#chips .chip .s').evaluateAll((all) => all.filter((e) => e.checkVisibility() && e.textContent).length), o.chips.length, `${what}: a summary on every row`);
        } else {
          for (const edge of ['left', 'top', 'right']) assert.ok(Math.abs(o.contents[edge] - card[edge]) < 1, `${what}: Contents in the card's place`);
          assert.equal(o.card, null, what);
          assert.equal(o.rows.filter((r) => r.summary).length, o.rows.length, `${what}: a summary on every row`);
          await toggle(frame).click();
        }
      }
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('inline, an outline open beside the card makes the frame as tall as its rows need, and folded the frame fits the card again', { timeout: 90000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context }, { width: 1100 });
  try {
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    await toggle(frame).click();
    assert.equal((await outline(frame)).mode, 'strip');
    const short = await fitted(frame, seen);
    await toggle(frame).click();
    assert.equal((await outline(frame)).mode, 'side');
    await until(() => frameHeight(tab), (h) => h >= short.asked + 40, 'the frame to grow for the rows');
    const o = await outline(frame);
    assert.ok(o.chips.every((c) => c.shown) && o.more.length === 0, 'every row shows');
    assert.ok(o.box.bottom <= (await frameHeight(tab)), 'the outline is inside the frame');
    await toggle(frame).click();
    const back = await fitted(frame, seen);
    assert.ok(Math.abs(back.asked - short.asked) <= 2, `folded, the frame fits the card again: ${back.asked}px, was ${short.asked}px`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('in the chat the rail does not scroll: it shows the numbers round the step you are on and, at an end with more, how many more, which opens Contents', { timeout: 240000 }, async () => {
  const long = await longLesson();
  for (const [touch, look] of [[false, 'dark'], [true, 'light']]) {
    const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE[look].context }, { width: 760, touch });
    try {
      await tab.setViewportSize({ width: 800, height: 1400 }); // room for all of Contents on the screen
      await inChat(tab, look);
      await skipThrough(bridge, frame, long);
      const total = 15; // the goal, 12 steps, the review and the recap
      const strip = async (what, ends) => {
        const fit = await fitted(frame, seen);
        const o = await outline(frame);
        assert.equal(o.mode, 'strip', what);
        assert.equal(o.chips.length, total, what);
        assert.deepEqual(await innerScrolls(frame), [], `${what}: the numbers do not scroll in the rail`);
        assert.ok(o.box.bottom <= fit.needs, `${what}: the rail ends inside the page`);
        assert.ok(o.current.whole, `${what}: the number of the step you are on shows whole`);
        const shown = o.chips.filter((c) => c.shown);
        assert.ok(shown.length >= 8, `${what}: ${shown.length} numbers show`);
        const first = o.chips.findIndex((c) => c.shown);
        assert.deepEqual(o.chips.map((c) => c.shown), o.chips.map((_, k) => k >= first && k < first + shown.length), `${what}: the numbers that show are side by side`);
        const hidden = { above: first, below: total - first - shown.length };
        assert.deepEqual(o.more.map((m) => m.text), [hidden.above ? `+${hidden.above}` : null, hidden.below ? `+${hidden.below}` : null].filter(Boolean), `${what}: how many more at each end`);
        assert.deepEqual({ above: hidden.above > 0, below: hidden.below > 0 }, ends, what);
        return o;
      };
      await strip('on a review card', { above: true, below: false });
      if (touch) await shoot(tab, frame, 'fix-outline-light');
      await goTo(frame, 7);
      await strip('half way', { above: true, below: true });
      await goTo(frame, 1);
      await strip('on the first step', { above: false, below: true });
      if (!touch) await shoot(tab, frame, 'fix-outline');
      // The end that says how many more opens Contents in the card's place, with every step to pick, and the keyboard on
      // the first of those it counts. Two taps, nothing scrolled.
      const opens = async (end, on, what) => {
        await steady(frame);
        await tap(tab, frame.locator(end), touch);
        await steady(frame);
        const o = await outline(frame);
        assert.deepEqual([Boolean(o.contents), o.rows.length], [true, total], what);
        const shown = await rowsInView(tab, frame);
        assert.deepEqual([shown.whole.length, shown.focus], [total, on], `${what}: every row, the keyboard on ${on}`);
      };
      await opens('#more-down', (await counted(frame)).below[0], 'the end below');
      await tap(tab, frame.locator('#map-list .map-row').nth(total - 1), touch);
      assert.equal(await at(frame), 'step-recap', 'the recap, two taps away');
      // Its card, with all there is to go over, is tall enough for every number.
      await strip('on the recap', { above: false, below: false });
      // And the end above, the keyboard on the last of those it counts.
      await goTo(frame, 12);
      await strip('on the last step', { above: true, below: false });
      await opens('#more-up', (await counted(frame)).above.at(-1), 'the end above');
      await tap(tab, frame.locator('#map-list .map-row').nth(2), touch);
      assert.equal(await at(frame), `step-${long.lesson.blocks[1].id}`, 'step 2, two taps away');
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('an end of the rail opens Contents at the steps it counts: tapped, with nothing scrolled, the nearest of them shows, and the next tap opens it', { timeout: 240000 }, async () => {
  const long = await longLesson();
  let ups = 0; // how many times the end above was tried: only where the rail has one
  // The owner's chat (717px) with balisong, 6 steps (8 rows, with the goal and the recap), under a cap: a mouse, and a
  // touch screen (numbers 44px apart). The 12-step lesson at 760px with Larger text, and on a touch screen, in a window
  // not much taller than ten numbers.
  for (const [name, width, touch, text, cap] of [['balisong', 717, false, null, 360], ['balisong', 717, true, null, 400], ['long', 760, false, 'larger', null], ['long', 760, true, null, null]]) {
    const what = `${name} at ${width}px${touch ? ', touch' : ''}${text ? `, ${text} text` : ''}`;
    const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context, ...(cap ? { containerDimensions: { maxHeight: cap } } : {}) }, { width, touch });
    try {
      await tab.setViewportSize({ width: 800, height: 700 });
      await inChat(tab, 'dark');
      if (name === 'balisong') await teach(bridge, 'balisong-y2k');
      else {
        await bridge.sendToolInput({ arguments: long.args });
        await bridge.sendToolResult(long.taught);
      }
      await opened(frame);
      await press(frame);
      if (text) {
        await frame.locator('#settings-btn').click();
        await frame.locator(`input[name="text"][value="${text}"]`).check({ force: true });
        await frame.locator('#settings-btn').click();
      }
      const rows = frame.locator('#map-list .map-row');
      const { blocks } = (name === 'balisong' ? results['balisong-y2k'].args : long).lesson;
      // Step 2, from its number in the rail.
      await tap(tab, frame.locator('#chips .chip').nth(2), touch);
      await fits(frame, cap ?? Infinity);
      const { above, below } = await counted(frame);
      assert.ok(below.length > 0, `${what}: the rail leaves out steps below: ${JSON.stringify({ above, below })}`);
      // Contents opens with the nearest of the steps the end counts whole on the screen, and the keyboard on it.
      const opens = async (end, on) => {
        await tap(tab, frame.locator(end), touch);
        const shown = await rowsInView(tab, frame, cap ?? Infinity);
        assert.ok((await outline(frame)).contents, `${what}: Contents, by ${end}`);
        assert.equal(shown.focus, on, `${what}, ${end}: the keyboard on the one nearest the rail’s numbers`);
        assert.ok(shown.whole.includes(on), `${what}, ${end}: it shows: ${JSON.stringify(shown)}`);
        return shown.whole;
      };
      const whole = await opens('#more-down', below[0]);
      if (name === 'balisong' && !touch) await snap(tab, 'fix-outline-more');
      if (!touch) {
        // Esc gives the keyboard back to the end it came from, there still once the frame fits the card again, and
        // Enter there opens the rows the same way.
        await tab.keyboard.press('Escape');
        await fits(frame, cap ?? Infinity);
        assert.equal(await frame.evaluate(() => document.activeElement.id), 'more-down', `${what}: Esc, back to the end`);
        await tab.keyboard.press('Enter');
        assert.deepEqual((await rowsInView(tab, frame, cap ?? Infinity)).whole, whole, `${what}: Enter opens the same rows`);
      }
      await tap(tab, rows.nth(below[0]), touch);
      assert.equal(await at(frame), `step-${blocks[below[0] - 1]?.id ?? 'recap'}`, `${what}: two taps away`);
      // From the last step, the end above, where the rail has one there.
      await goTo(frame, blocks.length);
      await fits(frame, cap ?? Infinity);
      const back = await counted(frame);
      if (back.above.length) {
        ups += 1;
        const up = back.above.at(-1);
        await opens('#more-up', up);
        await tap(tab, rows.nth(up), touch);
        assert.equal(await at(frame), up ? `step-${blocks[up - 1].id}` : 'step-goal', `${what}: two taps away`);
      }
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
  assert.ok(ups > 0, 'the end above was tried too');
});

// A chat takes a moment to fit the frame to the page. Contents, closed and opened again within it, finds the frame still
// as tall as it needs, and then gets the card's height first, which takes the view off the step it opened at.
test('Contents opened again before the chat has fitted the frame to the card still shows the step it opens at, once the frame fits', { timeout: 120000 }, async () => {
  const long = await longLesson();
  for (const by of ['Enter', 'a press']) {
    const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context }, { width: 760 });
    try {
      await tab.setViewportSize({ width: 800, height: 600 });
      await bridge.sendToolInput({ arguments: long.args });
      await bridge.sendToolResult(long.taught);
      await opened(frame);
      await press(frame);
      await fits(frame);
      const [on] = (await counted(frame)).below;
      await tap(tab, frame.locator('#more-down'));
      const first = await rowsInView(tab, frame);
      assert.ok(first.focus === on && first.whole.includes(on) && !first.whole.includes(0), `${by}: Contents opens further down, at step ${on}: ${JSON.stringify(first)}`);
      // The chat is slow now: the page has asked for the card's height, and for that of Contents, before it gets either.
      seen.held = true;
      const asked = seen.sizes.length;
      await tab.keyboard.press('Escape');
      await until(() => seen.sizes.length, (n) => n > asked, `${by}: the page to ask for the card's height`);
      if (by === 'Enter') await tab.keyboard.press('Enter');
      else await tap(tab, frame.locator('#more-down'));
      await until(() => seen.sizes.length, (n) => n > asked + 1, `${by}: the page to ask for that of Contents`);
      const heights = seen.sizes.slice(asked);
      assert.ok(heights[0] < heights.at(-1) - 100, `${by}: the card's height, then that of Contents: ${heights}`);
      for (const px of heights) {
        await tab.evaluate((h) => (document.getElementById('f').style.height = `${h}px`), px);
        await until(() => frame.evaluate(() => innerHeight), (h) => Math.abs(h - px) <= 1, `${by}: the frame to be ${px}px tall`);
      }
      assert.deepEqual(await rowsInView(tab, frame), first, `${by}: the same rows, the keyboard on the same one`);
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

// A press counts only if the button is let go where it went down. A chat may slide the frame to each new height, as the
// MCP Apps reference host does, and a card changes its own as what is in it does.
test('in the chat a number or an end of the rail that is held down stays under the mouse while the frame or the card changes height, and the press counts: the step opens, or Contents', { timeout: 240000 }, async () => {
  const long = await longLesson();
  // The steps it is tried on, the first, the fifth and the last, are notes of a line, shorter than the rail.
  const { lesson } = long.taught.structuredContent;
  const [notes, others] = [true, false].map((is) => lesson.blocks.filter((b) => (b.type === 'note') === is));
  for (const b of notes) b.text = 'One idea, in a line.';
  lesson.blocks = [notes[0], ...others.slice(0, 3), notes[1], ...others.slice(3), ...notes.slice(2)];
  for (const size of [{ width: 760 }, { width: 717, maxHeight: 460 }]) {
    const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context, containerDimensions: size }, { width: size.width });
    try {
      await bridge.sendToolInput({ arguments: long.args });
      await bridge.sendToolResult(long.taught);
      await opened(frame);
      await press(frame);
      const chips = frame.locator('#chips .chip');
      const total = await chips.count();
      // The rail as it is: its first number, its last, and its ends.
      const strip = async () => {
        const o = await outline(frame);
        return { mode: o.mode, first: o.chips.findIndex((c) => c.shown), last: o.chips.findLastIndex((c) => c.shown), ends: o.more.map((m) => m.text) };
      };
      const taller = (px) => tab.evaluate((by) => {
        const f = document.getElementById('f');
        f.style.height = `${f.offsetHeight + by}px`;
      }, px);
      // The open card with this much more room in it than it needs.
      const roomier = async (px) => {
        await frame.evaluate((by) => (document.querySelector('.step[data-state="now"] .cell').style.paddingBottom = `${by}px`), px);
        await drawnTwice(frame);
      };
      // On step k, holds down each part of the rail that which() picks while change is made, from a card this roomy: with
      // 300px more in it a card is taller than the ten numbers the rail always has room for, so the rail goes by it.
      const each = async (k, what, change, { room = 0, which = () => true } = {}) => {
        const lay = async (px) => {
          if ((await outline(frame)).contents) await tab.keyboard.press('Escape');
          if ((await stepOn(frame)) !== k) await goTo(frame, k);
          await roomier(px);
          await steady(frame);
          return strip();
        };
        const { first, last, ends } = await lay(room);
        assert.ok(ends.length > 0, `step ${k}: the rail leaves some out`);
        const parts = [...Array.from({ length: last - first + 1 }, (_, i) => first + i), ...(first > 0 ? ['#more-up'] : []), ...(last < total - 1 ? ['#more-down'] : [])];
        for (const part of parts.filter((name) => which(name, first, last))) {
          const said = `on ${k}, ${what}, ${part} held (${JSON.stringify(await lay(room))})`;
          assert.equal(await holdThrough(tab, frame, typeof part === 'number' ? chips.nth(part) : frame.locator(part), change), 0, `${said}: it stays under the mouse`);
          if (typeof part === 'number') assert.equal(await stepOn(frame), part, `${said}: its step opens`);
          else assert.ok((await outline(frame)).contents, `${said}: Contents opens`);
        }
        await lay(0);
      };
      const ENDS = (part, first, last) => [first, last, '#more-up', '#more-down'].includes(part);
      if (size.maxHeight) {
        await each(1, `the frame a little taller, in a chat ${size.maxHeight}px high`, taller);
      } else {
        // The rail at its start, with an end on both sides, and at its end.
        for (const k of [1, 5, 12]) {
          await each(k, 'the frame a little taller', taller, { which: ENDS });
          await each(k, 'the card taller', (i) => roomier(300 + 30 * i), { room: 300, which: ENDS });
          await each(k, 'the card shorter', (i) => roomier(300 - 60 * i), { room: 300 });
        }
        // A press may leave the keyboard where it was, as in Safari and Firefox on a Mac.
        await frame.evaluate(() => addEventListener('mousedown', (e) => e.preventDefault()));
        await each(12, 'the card shorter, the button without the keyboard', (i) => roomier(300 - 60 * i), { room: 300 });
      }
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('in a chat that slides the frame to its height, a number pressed while it still slides opens its step', { timeout: 120000 }, async () => {
  const long = await longLesson();
  // Each step has a height of its own, more than the ten numbers the rail always has room for, so the page asks for a new
  // one at every press, whichever steps the rail shows.
  long.taught.structuredContent.lesson.blocks.filter((b) => b.type === 'note').forEach((b, k) => (b.text += '\n\nOne more line.'.repeat(10 + k)));
  const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context }, { width: 717 });
  try {
    await bridge.sendToolInput({ arguments: long.args });
    await bridge.sendToolResult(long.taught);
    await opened(frame);
    await press(frame);
    await fitted(frame, seen);
    await steady(frame);
    // The chat slides the frame to each height the page asks for: here as far along its way as the test says, so that it
    // makes no difference how busy the machine is.
    await tab.evaluate(() => (document.getElementById('f').style.transition = 'height 60s linear'));
    const slid = async (part) => {
      await tab.evaluate((p) => {
        const [slide] = document.getElementById('f').getAnimations();
        slide.pause();
        slide.currentTime = p * slide.effect.getComputedTiming().duration;
      }, part);
      await drawnTwice(frame);
    };
    // The first number in the frame's view, then the last one, and again: each but the first is pressed while the frame
    // slides for the one before.
    let slides = false;
    for (const end of [0, -1, 0, -1]) {
      const inView = [];
      for (const [j, chip] of (await outline(frame)).chips.entries()) if (chip.shown && (await onScreen(tab, frame.locator('#chips .chip').nth(j))).whole) inView.push(j);
      const k = inView.at(end);
      const p = await onScreen(tab, frame.locator('#chips .chip').nth(k));
      await tab.mouse.move(p.x, p.y);
      await tab.mouse.down();
      if (slides) for (const part of [0.4, 0.6, 0.8]) await slid(part);
      await tab.mouse.up();
      assert.equal(await stepOn(frame), k, `number ${k} opens its step`);
      const { asked } = await fitted(frame, seen); // the page has asked for the new step's height
      await until(() => tab.evaluate(() => parseFloat(document.getElementById('f').style.height)), (h) => h === asked, 'the chat to set off for it');
      await slid(0.2);
      slides = true;
    }
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// In a side panel and in full screen the steps down the side go by the window's height.
for (const [what, size] of [
  ['a number of the rail', { width: 717, height: 380 }],
  ['a row beside the card', { width: 1200, height: 420 }],
]) {
  test(`where the view fills the window, ${what} that is held down while the window changes height stays under the mouse, and opens its step`, { timeout: 120000 }, async () => {
    const long = await longLesson();
    const host = await openHost(CAPS, { ...FILLED, ...CLAUDE.dark.context }, { width: size.width });
    const { tab, frame, bridge, seen } = host;
    try {
      await windowed(host, size);
      await bridge.sendToolInput({ arguments: long.args });
      await bridge.sendToolResult(long.taught);
      await opened(frame);
      await press(frame);
      const all = frame.locator('#chips .chip');
      const total = await all.count();
      const shown = async () => (await outline(frame)).chips.filter((c) => c.shown).length;
      const before = await shown();
      assert.ok(before < total, `${before} of ${total} show`);
      let tried = 0;
      // Half way, with more above and below; and at the end.
      for (const k of [6, total - 1]) {
        for (let j = 0; j < total; j++) {
          if ((await stepOn(frame)) !== k) await goTo(frame, k);
          await windowed(host, size);
          await drawnTwice(frame);
          if (!(await pressable(all.nth(j)))) continue;
          tried += 1;
          // Tall enough in the end for more of them.
          const moved = await holdThrough(tab, frame, all.nth(j), (i) => windowed(host, { ...size, height: size.height + 60 * i }));
          assert.equal(moved, 0, `on ${k}, ${j} held: it stays under the mouse`);
          assert.equal(await stepOn(frame), j, `on ${k}, ${j} held: its step opens`);
          assert.ok((await shown()) > before, `on ${k}, ${j} held: let go, the steps take the room`);
        }
      }
      assert.ok(tried > 4, `${tried} tried`);
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  });
}

test('in the chat the arrows go on past the numbers the rail shows: each one they reach shows, with the keyboard on it; an end then counts from there, and Enter opens the step', { timeout: 120000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context, containerDimensions: { maxHeight: 360 } }, { width: 717 });
  try {
    await teach(bridge, 'balisong-y2k');
    await opened(frame);
    await press(frame);
    const chips = frame.locator('#chips .chip');
    const total = await chips.count();
    await tap(tab, chips.nth(2), false);
    await until(() => frameHeight(tab), (h) => h === 360, 'the frame at the cap');
    const on = () => frame.evaluate(() => [...document.querySelectorAll('#chips .chip')].indexOf(document.activeElement));
    const { below } = await counted(frame);
    assert.ok(below.length > 0, `the rail leaves out steps below: ${JSON.stringify(below)}`);
    await chips.nth(2).focus();
    for (let k = 3; k < total; k++) {
      await tab.keyboard.press('ArrowDown');
      assert.equal(await on(), k, `ArrowDown to number ${k}`);
      assert.ok((await onScreen(tab, chips.nth(k))).whole, `number ${k} shows whole`);
    }
    // On the recap's number, with step 2 open still: the end above counts the numbers that made room for it, and opens
    // Contents at them.
    const { above } = await counted(frame);
    assert.ok(above.length > 0, `the rail leaves out steps above: ${JSON.stringify(await counted(frame))}`);
    await tap(tab, frame.locator('#more-up'), false);
    const up = await rowsInView(tab, frame, 360);
    assert.equal(up.focus, above.at(-1), `the keyboard on the one nearest the rail’s numbers: ${JSON.stringify({ above, ...up })}`);
    assert.ok(up.whole.includes(up.focus), `it shows: ${JSON.stringify(up)}`);
    // Esc, back to that end; from the numbers, Home shows the first, and End and Enter open the recap.
    await tab.keyboard.press('Escape');
    assert.equal(await frame.evaluate(() => document.activeElement.id), 'more-up', 'Esc, back to the end');
    await chips.nth(total - 1).focus();
    await tab.keyboard.press('Home');
    assert.deepEqual([await on(), (await onScreen(tab, chips.nth(0))).whole], [0, true], 'Home, to the goal’s number');
    await tab.keyboard.press('End');
    assert.deepEqual([await on(), (await onScreen(tab, chips.nth(total - 1))).whole], [total - 1, true], 'End, to the recap’s number');
    await tab.keyboard.press('Enter');
    assert.equal(await at(frame), 'step-recap');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('in the outline an end cut short shows the rows it counts, and once the student moves, the step you are on is in view again', { timeout: 120000 }, async () => {
  const long = await longLesson();
  const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context }, { width: 1200 });
  try {
    await bridge.sendToolInput({ arguments: long.args });
    await bridge.sendToolResult(long.taught);
    await opened(frame);
    await press(frame);
    await tap(tab, frame.locator('#chips .chip').nth(2), false);
    await fitted(frame, seen);
    // In the chat, with more rows than ten beside a short card: the end below shows the rows it counts.
    const { mode, more } = await outline(frame);
    const { below } = await counted(frame);
    assert.deepEqual([mode, more.map((m) => m.text)], ['side', [`+${below.length}`]]);
    await tap(tab, frame.locator('#more-down'), false);
    const o = await outline(frame);
    assert.deepEqual([o.mode, o.contents], ['side', null], 'in the outline, not in Contents');
    assert.ok(o.chips[below[0]].shown && !o.chips[0].shown, `the rows it counts: ${JSON.stringify(o.chips.map((c) => c.shown))}`);
    assert.equal(await frame.evaluate(() => [...document.querySelectorAll('#chips .chip')].indexOf(document.activeElement)), below[0], 'the keyboard on the first of them');
    // On to the last step, then to step 3 and back to step 2: each time, the row of the step you are on shows.
    for (const k of [12, 3, 2]) {
      await goTo(frame, k);
      assert.equal(await at(frame), `step-${long.lesson.blocks[k - 1].id}`);
      assert.ok((await onScreen(tab, frame.locator('#chips [aria-current="step"]'))).whole, `step ${k}: its row shows`);
    }
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('the run’s two columns go by the card’s width: one in a narrow panel’s card, two beside an open outline and in a wide card', { timeout: 90000 }, async () => {
  const columns = (frame) => frame.evaluate(() => getComputedStyle(document.querySelector('.step[data-state="now"] .algo')).gridTemplateColumns.split(' ').length);
  for (const [width, mode, n] of [[620, 'strip', 1], [1050, 'side', 2], [1200, 'strip', 2]]) {
    const host = await openHost(CAPS, { ...FILLED, ...CLAUDE.dark.context }, { width });
    const { tab, frame, bridge, seen } = host;
    try {
      await windowed(host, { width, height: 800 });
      await teach(bridge, 'quicksort');
      await opened(frame);
      await press(frame);
      if ((await outline(frame)).mode !== mode) await toggle(frame).click();
      assert.equal((await outline(frame)).mode, mode);
      await goTo(frame, 2);
      assert.equal(await at(frame), 'step-run');
      const card = (await outline(frame)).card.width;
      assert.equal(await columns(frame), n, `${width}px, outline ${mode}: ${n} column(s) in a ${Math.round(card)}px card`);
      if (width === 1050) {
        await inChat(tab, 'dark');
        await shoot(tab, frame, 'fix-outline-run');
      }
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('in the whole lesson, "you are here" follows the card being read, and steps not seen yet are not marked done', { timeout: 90000 }, async () => {
  const host = await openHost(CAPS, { ...FILLED, ...CLAUDE.dark.context }, { width: 1280 });
  const { tab, frame, bridge, seen } = host;
  try {
    await windowed(host, { width: 1280, height: 800 });
    const marks = () => marksOf(frame);
    const start = async () => {
      await frame.evaluate(() => scrollTo(0, 0));
      await teachWhole(bridge);
      await until(marks, (m) => m.length === 7 && m[0] === 'here', 'the whole lesson, from its top');
      assert.equal((await outline(frame)).mode, 'side');
      assert.equal(await frame.evaluate(() => scrollY), 0);
    };
    await start();
    assert.deepEqual(await marks(), ['here', 'none', 'none', 'none', 'none', 'none', 'none'], 'on first sight the goal is where you are, and no step is done');
    // The wheel, down the page: "you are here" goes with the card at the top of the view, and the cards it passes are
    // read. The run has a result of its own: not run yet.
    await wheelToCard(tab, frame, 'check');
    await until(marks, (m) => m[3] === 'here', '"you are here" on the question');
    assert.deepEqual(await marks(), ['done', 'done', 'none', 'here', 'none', 'none', 'none'], 'the steps read are done, the run not run, and the rest not seen');
    await inChat(tab, 'dark');
    await snap(tab, 'fix-outline-whole');
    await tab.mouse.wheel(0, 5000);
    await until(marks, (m) => m.at(-1) === 'here', '"you are here" on the recap, at the foot of the page');
    assert.equal((await marks())[4], 'done', 'the comparison, read on the way');

    // A row brings its card up. The cards the page scrolls past on its way are not read for that.
    await start();
    await frame.locator('#chips .chip').nth(5).click();
    await until(marks, (m) => m[5] === 'here', '"you are here" on the practice');
    assert.ok((await frame.evaluate(() => scrollY)) > 0, 'the page scrolled to it');
    assert.deepEqual(await marks(), ['done', 'none', 'none', 'none', 'none', 'here', 'none'], 'none of the cards on the way is marked read');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('the whole lesson opens at the card the student is on, and each way back opens the step they were on, or have picked, answered or read since', { timeout: 240000 }, async () => {
  // Where the student is in the chat; what they do in the whole lesson; the way back: the page's own button, its settings,
  // or the host's, which says the mode before it sizes the frame or after (sized: the size comes first, both ways); and
  // the step that opens then.
  const ways = [
    { on: 'check', back: 'button', opens: 'check' },
    { on: 'run', does: 'picks', back: 'settings', opens: 'vs' },
    { on: 'run', does: 'picks', back: 'button', opens: 'goal' },
    { on: 'run', does: 'reads', back: 'button', opens: 'vs' },
    { on: 'run', does: 'looks', back: 'button', opens: 'run' },
    { on: 'run', does: 'answers', back: 'settings', opens: 'check' },
    { on: 'idea', does: 'reads', back: 'host', opens: 'run' },
    { on: 'check', does: 'picks', back: 'host', sized: true, opens: 'practice' },
  ];
  const ids = ['goal', 'idea', 'run', 'check', 'vs', 'practice', 'recap'];
  for (const { on, does, back, sized = false, opens } of ways) {
    const what = `${on}, ${does ?? 'nothing'}, ${back}${sized ? ', sized first' : ''}`;
    // A chat 760px wide that lets a view be 500px tall, in a window 1280px by 800.
    const { tab, frame, bridge, seen, setContext } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context, containerDimensions: { maxHeight: 500 } }, { width: 760 });
    try {
      await tab.setViewportSize({ width: 1280, height: 800 });
      const size = async (width, height) => {
        await tab.evaluate(([w, h]) => Object.assign(document.getElementById('f').style, { width: `${w}px`, height: `${h}px` }), [width, height]);
        await until(() => frame.evaluate(() => `${innerWidth}, ${innerHeight}`), (now) => now === `${width}, ${height}`, `the frame to be ${width} by ${height}`);
        await drawnTwice(frame);
      };
      bridge.onrequestdisplaymode = async ({ mode }) => {
        const [width, height] = mode === 'fullscreen' ? [1280, 800] : [760, 500];
        seen.held = true; // the frame gets this size, and none that the page asked for before
        await steady(frame);
        if (sized) await size(width, height);
        setContext({ displayMode: mode });
        if (!sized) await size(width, height);
        seen.held = false;
        return { mode };
      };
      // A lesson that opens whole in full screen; the first, step by step there too, opens whole from the settings.
      if (does) await teachWhole(bridge);
      else await teach(bridge, 'quicksort');
      await opened(frame);
      await press(frame);
      await goTo(frame, ids.indexOf(on));
      assert.equal(await at(frame), `step-${on}`, what);
      if (does) await frame.locator('#full-btn').click();
      else {
        await frame.locator('#settings-btn').click();
        await frame.locator('label.seg', { hasText: 'Whole lesson' }).click();
      }
      await until(() => frame.evaluate(() => [innerWidth, innerHeight, document.getElementById('nb').classList.contains('whole')]), (v) => v.join() === '1280,800,true', `${what}: the whole lesson in full screen`);
      // Chosen in the settings, it shows once they close.
      if (!does) await frame.locator('#settings-done').click();
      await drawnTwice(frame);
      const top = await topOf(frame, on);
      assert.ok(Math.abs(top - (await restOf(frame))) < 1, `${what}: the card they were on is up, just under the head: ${top}px down the view`);
      assert.equal(await hereIn(frame), ids.indexOf(on), `${what}: and is where they are`);
      // Level with the outline beside it.
      assert.ok(Math.abs(top - (await outline(frame)).box.top) < 1, `${what}: ${top}px down, and the outline ${(await outline(frame)).box.top}px`);

      if (!does) {
        // The keyboard is on the card: an arrow key scrolls the page, and does not change the setting back.
        await tab.keyboard.press('ArrowDown');
        await until(() => topOf(frame, on), (y) => y < top, `${what}: the arrow scrolls`);
        assert.equal(await frame.locator('input[name="view"]:checked').getAttribute('value'), 'whole', what);
        await tab.keyboard.press('ArrowUp');
        await until(() => topOf(frame, on), (y) => y === top, `${what}: and back`);
        await inChat(tab, 'dark');
        await tab.mouse.move(1279, 799); // off the rows
        await snap(tab, 'fix-outline-opens');
      }

      if (does === 'picks') await tap(tab, frame.locator('#chips .chip').nth(ids.indexOf(opens)), false);
      // To read a card takes a while. A look goes down over the cards to the lesson's end, however long it rests there.
      if (does === 'reads') {
        await wheelToCard(tab, frame, opens);
        await until(() => hereIn(frame), (k) => k === ids.indexOf(opens), `${what}: "you are here" on ${opens}`);
        await goBy(frame, 6000);
      }
      if (does === 'looks') {
        const y = () => frame.evaluate(() => scrollY);
        while (!(await frame.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 1))) await wheel(tab, 400, y);
        await until(() => hereIn(frame), (k) => k === 6, `${what}: "you are here" on the recap`);
        await goBy(frame, 6000);
      }
      // Into the middle of the run, which is taller than the chat lets a view be.
      if (does === 'reads' && opens === 'run') await wheel(tab, 300, () => topOf(frame, opens));
      if (does === 'answers') {
        await wheelToCard(tab, frame, 'check');
        await tap(tab, frame.locator('#step-check .opt').nth(inStep3('wrong')), false);
        await tap(tab, frame.locator('#step-check [data-primary]'), false);
      }
      if (does !== 'looks') await until(() => hereIn(frame), (k) => k === ids.indexOf(opens), `${what}: "you are here" on ${opens}`);

      if (back === 'host') {
        // The host may first make the frame as tall as it last heard the page to be: then nothing is left to scroll, and
        // the page is at its top.
        if (sized) {
          await size(760, 3400);
          assert.equal(await hereIn(frame), ids.indexOf(opens), `${what}: "you are here" stays`);
          assert.deepEqual((await marksOf(frame)).slice(1, 5), ['done', 'none', 'none', 'none'], `${what}: no card the page moved past is marked read for that`);
        }
        setContext({ displayMode: 'inline' });
        if (!sized) await tab.evaluate(() => (document.getElementById('f').style.width = '760px'));
      } else {
        // Up at the page's top. A press in the goal's card there is not a step to go back to.
        await wheelToTop(tab, frame);
        await tap(tab, frame.locator('#goal-title'), false);
        if (back === 'button') await tap(tab, frame.locator('#full-btn'), false);
        else {
          await tap(tab, frame.locator('#settings-btn'), false);
          await tap(tab, frame.locator('label.seg', { hasText: 'One step' }), false);
          await tap(tab, frame.locator('#settings-done'), false);
        }
      }
      await until(() => frame.evaluate(() => document.getElementById('nb').classList.contains('whole')), (whole) => !whole, `${what}: one step at a time`);
      assert.equal(await at(frame), `step-${opens}`, `${what}: back on ${opens}`);
      if (back !== 'settings') await until(() => frame.evaluate(() => [innerWidth, innerHeight]), ([w, h]) => w === 760 && h <= 500, `${what}: back in the chat`);
      const heading = await frame.evaluate(() => {
        const r = document.querySelector('.step[data-state="now"] h2').getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, view: innerHeight };
      });
      assert.ok(heading.top >= 0 && heading.bottom <= heading.view, `${what}: its heading is in view: ${JSON.stringify(heading)}`);
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('Esc from the whole lesson: after an answer that card opens, with the keyboard where it was; after an answer and a scroll on to read the next card, that one does, though the first still shows', { timeout: 90000 }, async () => {
  for (const [what, reads, opens, focus] of [['answered', false, 'check', 'Try again'], ['answered, then read on', true, 'vs', 'heading']]) {
    const { tab, frame, bridge, seen, setContext } = await openHost(CAPS, { ...FILLED, ...CLAUDE.dark.context }, { width: 1280 });
    try {
      await windowed({ tab, setContext }, { width: 1280, height: 800 });
      await teachWhole(bridge);
      await opened(frame);
      await wheelToCard(tab, frame, 'check');
      await tap(tab, frame.locator('#step-check .opt').nth(inStep3('wrong')), false);
      await tap(tab, frame.locator('#step-check [data-primary]'), false);
      const tryAgain = () => frame.evaluate(() => document.activeElement.closest('.step')?.id === 'step-check' && document.activeElement.textContent.startsWith('Try again'));
      await until(tryAgain, Boolean, `${what}: the keyboard on Try again`);
      if (reads) {
        await wheelToCard(tab, frame, 'vs');
        await until(() => hereIn(frame), (k) => k === 4, `${what}: "you are here" on the next card`);
        assert.ok((await frame.evaluate(() => document.getElementById('step-check').getBoundingClientRect().bottom)) > 0, `${what}: the card with the answer shows still`);
      }
      await tab.keyboard.press('Escape');
      await until(() => frame.evaluate(() => document.getElementById('nb').classList.contains('whole')), (whole) => !whole, `${what}: one step at a time`);
      assert.equal(await at(frame), `step-${opens}`, what);
      if (focus === 'heading') assert.equal(await frame.evaluate(() => document.activeElement.matches('.step[data-state="now"] h2')), true, `${what}: the keyboard on its heading`);
      else assert.equal(await tryAgain(), true, `${what}: the keyboard on ${focus} still`);
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('opened by the host in full screen, in a frame it sized first, the whole lesson has the student’s card level with the outline, in the style it has there', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen, setContext } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context }, { width: 1280 });
  try {
    await tab.setViewportSize({ width: 1280, height: 800 });
    await teachWhole(bridge);
    await opened(frame);
    // The student has a style of their own there, picked in full screen before.
    const styled = (style) => until(() => frame.evaluate(() => document.documentElement.dataset.style), (s) => s === style, `the ${style} style`);
    setContext({ displayMode: 'fullscreen' });
    await frame.locator('#settings-btn').click();
    await frame.locator('#style-pick label.seg', { hasText: 'Bold' }).click();
    await styled('bold');
    await frame.locator('#settings-btn').click();
    setContext({ displayMode: 'inline' });
    await styled('claude');
    await press(frame);
    await goTo(frame, 5);
    await tab.evaluate(() => (document.getElementById('f').style.height = '800px'));
    await until(() => frame.evaluate(() => innerHeight), (h) => h === 800, 'the frame as tall as the window');
    await drawnTwice(frame);
    // The cards are taller in that style than in the chat's look, and the frame does not change size after.
    setContext({ displayMode: 'fullscreen' });
    await styled('bold');
    await drawnTwice(frame);
    const [card, box] = [await topOf(frame, 'practice'), (await outline(frame)).box.top];
    assert.ok(Math.abs(card - box) < 1, `the card ${card}px down, the outline ${box}px`);
    assert.equal(await hereIn(frame), 5);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('the whole lesson opened after steps were skipped has the student’s card level with the outline, though cards above it change height once they show; one being read stays where it is, too', { timeout: 120000 }, async () => {
  const ex = await load('python-basics');
  const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
  const args = { research: saved.structuredContent.research, lesson: ex.lesson };
  results.python = { args, result: await client.callTool({ name: 'teach', arguments: args }) };
  // What changes height once it shows: a photo's or a drawing's box beside the narrow strip, and a code step, when it
  // hears whether Python loaded (here it does not).
  for (const [name, path, id, width, mode] of [
    ['balisong-y2k', [1, 4], 'how', 620, 'strip'],
    ['balisong-y2k', [1, 6], 'check', 700, 'strip'],
    ['python', [3, 9], 'check', 1280, 'side'],
  ]) {
    const what = `${name}, step ${path.join(' to ')}, ${width}px`;
    const { tab, frame, bridge, seen, setContext } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context, containerDimensions: { maxHeight: 640 } }, { width: 760 });
    try {
      await tab.route(/cdn\.jsdelivr\.net/, (route) => route.abort());
      await tab.setViewportSize({ width: 1280, height: 800 });
      await teachWhole(bridge, name);
      await opened(frame);
      await press(frame);
      for (const k of path) await goTo(frame, k);
      assert.equal(await at(frame), `step-${id}`, what);
      // The frame is moved and sized first, then the mode is sent, as Claude does.
      await tab.evaluate((w) => Object.assign(document.getElementById('f').style, { width: `${w}px`, height: '800px' }), width);
      setContext({ displayMode: 'fullscreen', containerDimensions: { width, height: 800 } });
      await until(() => frame.evaluate(() => `${innerWidth} ${innerHeight} ${document.getElementById('nb').classList.contains('whole')}`), (now) => now === `${width} 800 true`, `${what}: the whole lesson in full screen`);
      const level = async () => (await topOf(frame, id)) - (await outline(frame)).box.top;
      await until(level, (px) => Math.abs(px) < 1, `${what}: the card level with the outline`, 3000);
      assert.equal((await outline(frame)).mode, mode, what);
      // Something over the card they read grows: the card does not move under them.
      const was = await topOf(frame, id);
      await frame.evaluate(() => document.querySelector('#step-intro .cell').append(Object.assign(document.createElement('p'), { textContent: 'One more line', style: 'height: 90px' })));
      await drawnTwice(frame);
      assert.ok(Math.abs((await topOf(frame, id)) - was) < 1, `${what}: the card stays where it is: ${was}px, then ${await topOf(frame, id)}px`);
      assert.deepEqual(seen.errors.filter((e) => !/jsdelivr|Failed to load resource|ERR_FAILED/.test(e)), []);
    } finally {
      await tab.close();
    }
  }
});

test('in the whole lesson, steps that were not on the screen are not marked done: opened again, or left by the keyboard for the page’s top', { timeout: 90000 }, async () => {
  const host = await openHost(CAPS, { ...FILLED, ...CLAUDE.dark.context }, { width: 1280 });
  const { tab, frame, bridge, seen, setContext } = host;
  try {
    await windowed(host, { width: 1280, height: 800 });
    await teachWhole(bridge);
    await opened(frame);
    const whole = (is) => until(() => frame.evaluate(() => document.getElementById('nb').classList.contains('whole')), (w) => w === is, is ? 'the whole lesson' : 'one step at a time');
    // Step 5, by its row. The host closes full screen and opens it again.
    const rows = frame.locator('#chips .chip');
    await rows.nth(5).click();
    const picked = ['done', 'none', 'none', 'none', 'none', 'here', 'none'];
    await until(() => marksOf(frame), (m) => m[5] === 'here', '"you are here" on step 5');
    for (const round of [1, 2]) {
      setContext({ displayMode: 'inline' });
      await whole(false);
      setContext({ displayMode: 'fullscreen' });
      await whole(true);
      await drawnTwice(frame);
      assert.deepEqual(await marksOf(frame), picked, `opened again, time ${round}: as it was`);
    }
    await steady(frame);
    // The recap, by its row, then the Home key: the browser takes the page to its top in a moment, over the cards between.
    // From there the settings, by the keyboard, go back to the recap, one step at a time and in the whole lesson.
    const between = async (what) => assert.deepEqual((await marksOf(frame)).slice(1, 6), ['none', 'none', 'none', 'none', 'none'], `${what}: the steps between, not on the screen yet, are not marked done`);
    await rows.nth(6).click();
    await until(() => marksOf(frame), (m) => m[6] === 'here', '"you are here" on the recap');
    await between('to the recap');
    await tab.keyboard.press('Home');
    await until(() => frame.evaluate(() => scrollY), (y) => y === 0, 'the page’s top');
    await until(() => hereIn(frame), (k) => k === 0, '"you are here" on the goal, at the top');
    await between('and up to the goal');
    const show = async (view) => {
      await frame.locator('#settings-btn').focus();
      await tab.keyboard.press('Enter');
      await frame.locator(`input[name="view"][value="${view}"]`).focus();
      await tab.keyboard.press('Space');
      await whole(view === 'whole');
      await frame.locator('#settings-done').focus();
      await tab.keyboard.press('Enter');
      await drawnTwice(frame);
    };
    await show('steps');
    assert.equal(await at(frame), 'step-recap', 'back on the recap');
    await show('whole');
    assert.equal(await hereIn(frame), 6);
    assert.ok(Math.abs((await topOf(frame, 'recap')) - (await restOf(frame))) < 1 || (await frame.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 1)), 'its card is up');
    await between('the whole lesson again');
    // The same on the way down: in a new lesson, the keyboard goes from the page's top to the recap's button.
    await teachWhole(bridge);
    await until(() => marksOf(frame), (m) => m.join() === 'here,none,none,none,none,none,none', 'the lesson from its top');
    await frame.locator('#step-recap [data-primary]').focus();
    await until(() => hereIn(frame), (k) => k === 6, '"you are here" on the recap');
    assert.equal((await marksOf(frame))[4], 'none', 'step 4, which did not show, is not marked done');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('in the whole lesson, going up the page marks only the cards the student stays on, and the last of them is the one to go back to', { timeout: 60000 }, async () => {
  const host = await openHost(CAPS, { ...FILLED, ...CLAUDE.dark.context }, { width: 1280 });
  const { tab, frame, bridge, seen } = host;
  try {
    await windowed(host, { width: 1280, height: 800 });
    await teachWhole(bridge);
    await until(() => marksOf(frame), (m) => m.length === 7, 'the whole lesson');
    // Step 5 by its row, then up to step 4, to read it. Then on up to the page's top.
    await tap(tab, frame.locator('#chips .chip').nth(5), false);
    await wheelToCard(tab, frame, 'vs');
    await until(() => hereIn(frame), (k) => k === 4, '"you are here" on step 4');
    await goBy(frame, 6000);
    await wheelToTop(tab, frame);
    await until(() => hereIn(frame), (k) => k === 0, 'the goal');
    assert.deepEqual(await marksOf(frame), ['here', 'none', 'none', 'none', 'done', 'none', 'none'], 'step 4 is done; step 1, gone past on the way to the top, is not');
    await tap(tab, frame.locator('#full-btn'), false);
    await until(() => frame.evaluate(() => document.getElementById('nb').classList.contains('whole')), (whole) => !whole, 'back in the chat');
    assert.equal(await at(frame), 'step-vs');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('in the whole lesson the first press on a row of the recap works, though the recap was not where the student was', { timeout: 120000 }, async () => {
  // The mouse, held on a row's button while the page draws, and let go.
  const hold = async (tab, frame, part) => {
    const p = await onScreen(tab, part);
    assert.ok(p.whole, `it shows whole, to press: ${JSON.stringify(p)}`);
    await tab.mouse.move(p.x, p.y);
    await tab.mouse.down();
    await drawnTwice(frame);
    await tab.mouse.up();
    await drawnTwice(frame);
  };
  for (const [what, context, size] of [
    ['a chat with no full screen', { displayMode: 'inline', availableDisplayModes: ['inline'] }, { width: 760, height: 900 }],
    ['full screen, a little short of the page’s foot', FILLED, { width: 1280, height: 1000 }],
  ]) {
    const host = await openHost(CAPS, { ...context, ...CLAUDE.dark.context }, { width: size.width });
    const { tab, frame, bridge, seen } = host;
    try {
      if (context === FILLED) await windowed(host, size);
      else await tab.setViewportSize(size);
      await teachWhole(bridge);
      await until(() => marksOf(frame), (m) => m.length === 7, 'the whole lesson');
      if (context !== FILLED) await until(() => frameHeight(tab), (h) => h > 2500, 'the frame to be as tall as the lesson');
      // To the recap: the chat scrolls to its end, or the page stops 60px short of its foot.
      const toRecap = async () => {
        if (context !== FILLED) await tab.evaluate(() => scrollTo(0, document.body.scrollHeight));
        else await frame.evaluate(() => scrollTo(0, document.documentElement.scrollHeight - innerHeight - 60));
        await drawnTwice(frame);
        await drawnTwice(frame);
      };
      const recap = frame.locator('#step-recap');
      await toRecap();
      await hold(tab, frame, recap.locator('.btn-row[title="Go to step 2"]'));
      await until(() => hereIn(frame), (k) => k === 2, `${what}: step 2, on the first press`, 2000);
      // The rows are drawn again only when what they show changes: a press on the goal changes nothing there.
      const row = await recap.locator('.btn-row[title="Go to step 2"]').elementHandle();
      await frame.locator('#goal-title').click();
      await until(() => hereIn(frame), (k) => k === 0, `${what}: the goal`);
      assert.ok(await row.evaluate((button) => button.isConnected), `${what}: the recap keeps its rows`);
      // Step 3 answered wrong: the recap has a row to try it again, which opens the review of it.
      await frame.locator('#step-check .opt').nth(inStep3('wrong')).click();
      await frame.locator('#step-check [data-primary]').click();
      assert.match(await frame.locator('#step-check .band').textContent(), /^Not quite/);
      // The page keeps what the check says on the screen until the chat has fitted the frame to it: scrolled after that.
      if (context !== FILLED) await until(() => frame.evaluate(() => Math.abs(document.documentElement.getBoundingClientRect().height - innerHeight)), (off) => off < 1, 'the frame to be as tall as the lesson again');
      await drawnTwice(frame);
      await toRecap();
      await hold(tab, frame, recap.locator('.btn-row[title="Try again"]'));
      await until(() => frame.evaluate(() => document.querySelector('#chips [aria-current="step"]').getAttribute('aria-label')), (name) => name.startsWith('Review'), `${what}: the review, on the first press`, 2000);
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('in a chat with no full screen, "you are here" in the whole lesson goes with what the student does and what they read', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS, { displayMode: 'inline', availableDisplayModes: ['inline'], ...CLAUDE.dark.context }, { width: 760 });
  try {
    await tab.setViewportSize({ width: 760, height: 800 });
    await teachWhole(bridge);
    const marks = () => marksOf(frame);
    await until(marks, (m) => m.length === 7, 'the whole lesson');
    await until(() => frameHeight(tab), (h) => h > 2500, 'the frame to be as tall as the lesson');
    assert.deepEqual(await marks(), ['here', 'none', 'none', 'none', 'none', 'none', 'none'], 'on first sight the goal is where you are');
    // The student picks an option in step 3 and checks it: they are on step 3, and the goal is seen.
    const onPage = (id) => async () => (await tab.locator('#f').boundingBox()).y + (await topOf(frame, id));
    await tab.evaluate(async (y) => scrollTo(0, y), (await onPage('check')()) - 350);
    await tap(tab, frame.locator('#step-check .opt').nth(inStep3('right')), false);
    assert.deepEqual(await marks(), ['done', 'none', 'none', 'here', 'none', 'none', 'none'], 'an option picked in step 3');
    // The chat moves a little, with step 2 still over step 3 on the screen: they are on step 3 all the same.
    await tab.evaluate(() => scrollBy(0, 40));
    await drawnTwice(frame);
    assert.equal(await hereIn(frame), 3, 'a little further on');
    await tab.evaluate(() => scrollBy(0, 160));
    await tap(tab, frame.locator('#step-check [data-primary]'), false);
    assert.equal(await hereIn(frame), 3, 'and answered');
    // They read on, with the wheel over the lesson: the chat scrolls it, and "you are here" goes with the card read.
    await wheelTo(tab, onPage('vs'));
    await until(() => hereIn(frame), (k) => k === 4, '"you are here" on the comparison');
    assert.deepEqual((await marks()).slice(0, 4), ['done', 'none', 'none', 'right'], 'the goal is read and the question right; steps 1 and 2 were not read');
    await wheelTo(tab, onPage('idea'));
    await until(() => hereIn(frame), (k) => k === 1, 'and back up to step 1');
    await wheelTo(tab, onPage('run'));
    await until(() => hereIn(frame), (k) => k === 2, 'and step 2');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('in a chat with no full screen, the whole lesson opens with the student’s card up on the screen; what the chat then scrolls past by itself is not read, nor gone back to', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS, { displayMode: 'inline', availableDisplayModes: ['inline'], ...CLAUDE.dark.context }, { width: 760 });
  try {
    // The chat scrolls in a box of its own, as Claude's does, 60px down the window.
    await tab.setViewportSize({ width: 760, height: 860 });
    await tab.evaluate(() => {
      document.documentElement.style.overflow = 'hidden';
      Object.assign(document.body.style, { marginTop: '60px', height: '800px', overflow: 'auto' });
    });
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    await goTo(frame, 3);
    assert.equal(await at(frame), 'step-check');
    const showWhole = async () => {
      await frame.locator('#settings-btn').click();
      await frame.locator('label.seg', { hasText: 'Whole lesson' }).click();
      await frame.locator('#settings-done').click();
      await until(() => frameHeight(tab), (h) => h > 2500, 'the frame to be as tall as the lesson');
    };
    await showWhole();
    const down = async () => (await tab.locator('#f').boundingBox()).y + (await topOf(frame, 'check')) - 60;
    await until(down, (y) => y > -1 && y < 9, 'step 3 at the top of the chat');
    // Once an observer in the frame sees a card on the screen, the page's own, which is older, has seen it too.
    const onScreenNow = (id) =>
      frame.evaluate((sel) => new Promise((sees) => new IntersectionObserver(([card], observer) => card.isIntersecting && (observer.disconnect(), sees())).observe(document.querySelector(sel))), `#step-${id}`);
    await onScreenNow('check');
    assert.equal(await hereIn(frame), 3);
    // Claude's answer comes under the lesson, and the chat scrolls to it, over as many frames as a chat takes.
    await tab.evaluate(() => {
      const chat = document.body;
      chat.append(Object.assign(document.createElement('p'), { textContent: 'Claude’s answer', style: 'height: 300px' }));
      const [from, end] = [chat.scrollTop, chat.scrollHeight - chat.clientHeight];
      return new Promise((there) => {
        let k = 0;
        const move = () => {
          k += 1;
          chat.scrollTop = from + ((end - from) * k) / 20;
          if (k < 20) requestAnimationFrame(move);
          else requestAnimationFrame(() => requestAnimationFrame(there));
        };
        move();
      });
    });
    await until(() => hereIn(frame), (k) => k === 6, 'the recap is on the screen');
    assert.deepEqual((await marksOf(frame)).slice(0, 6), ['done', 'done', 'none', 'none', 'none', 'none'], 'the comparison, step 4, which the chat scrolled past, is not marked done');
    // The student turns the wheel back up to the lesson's top, where its settings are.
    const y = () => tab.evaluate(() => document.body.scrollTop);
    while ((await y()) > 0) await wheel(tab, -400, y);
    await until(() => hereIn(frame), (k) => k === 0, 'the goal is on the screen');
    assert.deepEqual((await marksOf(frame)).slice(1, 6), ['done', 'none', 'none', 'none', 'none'], 'nor for going past it again on the way up');
    await tap(tab, frame.locator('#settings-btn'), false);
    await tap(tab, frame.locator('label.seg', { hasText: 'One step' }), false);
    await tap(tab, frame.locator('#settings-done'), false);
    assert.equal(await at(frame), 'step-check', 'back on step 3');
    // The same from the recap: its card comes up on the screen, and once the chat scrolls away from it, "you are here"
    // goes with what is on the screen.
    await goTo(frame, 6);
    await showWhole();
    await until(async () => (await tab.locator('#f').boundingBox()).y + (await topOf(frame, 'recap')) - 60, (y) => y > -1 && y < 9, 'the recap at the top of the chat');
    await onScreenNow('recap');
    assert.equal(await hereIn(frame), 6);
    await tab.evaluate(() => (document.body.scrollTop = 0));
    await until(() => hereIn(frame), (k) => k === 0, 'the goal, on the screen');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('with a page that scrolls smoothly, a row’s card is where the student is once it is up: a short one, and one too near the lesson’s end to come to the top', { timeout: 60000 }, async () => {
  const host = await openHost(CAPS, { ...FILLED, ...CLAUDE.dark.context }, { width: 1280 });
  const { tab, frame, bridge, seen } = host;
  try {
    // The tests' host asks for less motion; most students' does not.
    await tab.emulateMedia({ reducedMotion: 'no-preference' });
    await windowed(host, { width: 1280, height: 1000 });
    await teachWhole(bridge);
    await until(() => marksOf(frame), (m) => m.length === 7, 'the whole lesson');
    for (const [k, id] of [[1, 'idea'], [5, 'practice'], [1, 'idea']]) {
      await tap(tab, frame.locator('#chips .chip').nth(k), false);
      // At rest: just under the head, or as far as the page goes.
      let was = null;
      await until(
        async () => {
          const y = await frame.evaluate(() => scrollY);
          const still = y === was && (Math.abs((await topOf(frame, id)) - (await restOf(frame))) < 2 || (await frame.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 1)));
          was = y;
          return still;
        },
        Boolean,
        `step ${k} to come up`,
      );
      assert.equal(await hereIn(frame), k, `step ${k}, at rest`);
    }
    assert.deepEqual((await marksOf(frame)).slice(1, 6), ['here', 'none', 'none', 'none', 'none'], 'no other card is marked done: they only went by');
    // A little back up, and they are still on it. On down, and the next card is where they are once they read it.
    await wheel(tab, -40, () => topOf(frame, 'idea'));
    await drawnTwice(frame);
    assert.equal(await hereIn(frame), 1, 'a little back up');
    await wheelToCard(tab, frame, 'run');
    await until(() => hereIn(frame), (k) => k === 2, 'step 2, by the wheel');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('on a phone, in the whole lesson, Contents closed again leaves the card the student was on where it was, and a row brings its card up in the chat too', { timeout: 90000 }, async () => {
  {
    const host = await openHost(CAPS, { ...FILLED, ...CLAUDE.dark.context, platform: 'mobile' }, { width: 390 });
    const { tab, frame, bridge, seen } = host;
    try {
      await windowed(host, { width: 390, height: 780 });
      await teachWhole(bridge);
      await until(() => marksOf(frame), (m) => m.length === 7, 'the whole lesson');
      await wheelToCard(tab, frame, 'vs');
      await until(() => hereIn(frame), (k) => k === 4, 'step 4');
      const was = await topOf(frame, 'vs');
      await frame.locator('#segs').click();
      assert.ok((await outline(frame)).contents, 'Contents, in place of the cards');
      await tab.keyboard.press('Escape');
      assert.equal((await outline(frame)).contents, null);
      await drawnTwice(frame);
      assert.ok(Math.abs((await topOf(frame, 'vs')) - was) < 1, `step 4 is where it was: ${was}px down the view, then ${await topOf(frame, 'vs')}px`);
      assert.equal(await hereIn(frame), 4, 'and is where they are');
      // The settings close Contents too: they are what shows then, from their top, under the head.
      await frame.locator('#segs').click();
      await frame.locator('#settings-btn').click();
      const [settings, rest] = [(await outline(frame)).settings, await restOf(frame)];
      assert.ok(Math.abs(settings.top - rest) < 1, `the settings are in view: ${settings.top}px down it, and the head to ${rest - 16}px`);
      assert.equal((await outline(frame)).contents, null);
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
  {
    // In a chat with no full screen the frame grows again once the cards are back, and the card comes up on the screen.
    const { tab, frame, bridge, seen } = await openHost(CAPS, { displayMode: 'inline', availableDisplayModes: ['inline'], ...CLAUDE.dark.context, platform: 'mobile' }, { width: 390, touch: true });
    try {
      await tab.setViewportSize({ width: 390, height: 780 });
      await teachWhole(bridge);
      await until(() => marksOf(frame), (m) => m.length === 7, 'the whole lesson');
      await until(() => frameHeight(tab), (h) => h > 3500, 'the frame to be as tall as the lesson');
      await tap(tab, frame.locator('#segs'), true);
      await until(() => frameHeight(tab), (h) => h < 1500, 'the frame to be as tall as Contents');
      await tap(tab, frame.locator('#map-list .map-row').nth(4), true);
      await until(() => frameHeight(tab), (h) => h > 3500, 'the cards again');
      const top = async () => (await tab.locator('#f').boundingBox()).y + (await topOf(frame, 'vs'));
      const y = await until(top, (t) => t >= -1 && t < 260, 'step 4 to come up on the screen', 3000);
      assert.ok(y < 260);
      assert.equal(await hereIn(frame), 4);
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('"Test me first" in the whole lesson brings up the first check, with every card still there', { timeout: 60000 }, async () => {
  const host = await openHost(CAPS, { ...FILLED, ...CLAUDE.dark.context }, { width: 1280 });
  const { tab, frame, bridge, seen } = host;
  try {
    await windowed(host, { width: 1280, height: 800 });
    await teachWhole(bridge);
    await until(() => marksOf(frame), (m) => m.length === 7, 'the whole lesson');
    await tap(tab, frame.getByRole('button', { name: 'Test me first' }), false);
    await until(() => hereIn(frame), (k) => k === 2, 'the run, the first check');
    assert.equal(await frame.locator('.step .cell').evaluateAll((all) => all.filter((e) => e.getClientRects().length).length), 7, 'every card shows');
    const answer = await onScreen(tab, frame.locator('#step-run .algo-practice .answer'));
    assert.ok(answer.whole, `its question is open, with its answer box in view: ${JSON.stringify(answer)}`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('on a phone Contents opens with the step you are on in view', { timeout: 180000 }, async () => {
  const long = await longLesson();
  const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context }, { width: 760 });
  try {
    await skipThrough(bridge, frame, long);
    await goTo(frame, 13);
    assert.match(await at(frame), /-review$/);
    // A phone: the chat as wide as the screen, and the screen 780px tall.
    await tab.setViewportSize({ width: 390, height: 780 });
    await setWidth(tab, frame, 390);
    await frame.locator('#segs').click();
    await until(() => frame.evaluate(() => document.getElementById('step-map').getClientRects().length > 0), Boolean, 'Contents');
    // Where the row of the step you are on is on the screen, once the chat has made the frame as tall as Contents.
    const onScreen = async () => {
      const f = await tab.locator('#f').boundingBox();
      const r = await frame.evaluate(() => {
        const b = document.querySelector('#map-list [aria-current="step"]').getBoundingClientRect();
        return { top: b.top, bottom: b.bottom, page: document.documentElement.scrollHeight };
      });
      return { top: f.y + r.top, bottom: f.y + r.bottom, frame: f.height, page: r.page };
    };
    const here = await until(onScreen, (r) => r.frame >= r.page - 1 && r.frame > 900 && r.top >= 0 && r.bottom <= 780, 'the row of the step you are on to be on the screen');
    assert.ok(here.top >= 0 && here.bottom <= 780, JSON.stringify(here));
    assert.equal(await frame.evaluate(() => document.activeElement.getAttribute('aria-current')), 'step', 'and the keyboard on it');
    await inChat(tab, 'dark');
    await snap(tab, 'fix-outline-phone');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// On a phone: where the open card's title is down the view, and the foot of the head, which sticks to the top.
const titleAt = (frame) => frame.evaluate(() => ({ title: document.querySelector('.step[data-state="now"] h2').getBoundingClientRect().top, bar: document.getElementById('head').getBoundingClientRect().bottom }));
// Contents opened or closed by a tap on the head's track.
async function tapList(tab, frame, open) {
  await tap(tab, frame.locator('#segs'), true);
  await until(async () => Boolean((await outline(frame)).contents), (shows) => shows === open, open ? 'Contents to open' : 'Contents to close');
  await steady(frame);
}
// To step k by its row there.
async function tapStep(tab, frame, k) {
  await tapList(tab, frame, true);
  const row = frame.locator('#map-list .map-row').nth(k);
  const y = () => frame.evaluate(() => scrollY);
  for (let p = await onScreen(tab, row); !p.whole; p = await onScreen(tab, row)) await wheel(tab, p.y < tab.viewportSize().height / 2 ? -100 : 100, y);
  await tap(tab, row, true);
  await until(() => stepOn(frame), (on) => on === k, `step ${k}`);
  await steady(frame);
}
// The settings opened or closed by a tap on their button in the head.
async function tapSettings(tab, frame, open) {
  await tap(tab, frame.locator('#settings-btn'), true);
  await until(() => frame.locator('#settings').isVisible(), (shows) => shows === open, open ? 'the settings to open' : 'the settings to close');
  await steady(frame);
}
// They show from their top, in the card's place under the head, and nothing else does. done: Done is in view too, as it
// is wherever the page has a height of its own; in a chat that caps it they may go on below.
async function settingsShow(frame, what, { done = true } = {}) {
  await drawnTwice(frame);
  const s = await frame.evaluate(() => {
    const at = (id) => document.getElementById(id).getBoundingClientRect();
    return { top: at('settings').top, done: at('settings-done').bottom, bar: at('head').bottom, y: scrollY, view: innerHeight, lit: document.getElementById('settings-btn').getAttribute('aria-expanded') };
  });
  assert.ok(s.lit === 'true' && s.y === 0 && s.top > s.bar && s.top - s.bar <= 16 && (!done || s.done <= s.view), `${what}: they show from their top, just under the head: ${JSON.stringify(s)}`);
  const { card, contents } = await outline(frame);
  assert.deepEqual([card, contents], [null, null], `${what}: in the card's place, and Contents is closed`);
}

// The page on a phone's screen this size: in full screen, or in a chat with this context (keeps: the one height it keeps
// the frame at).
async function onPhone([width, height], use, chat = null, keeps = null) {
  const host = await openHost(CAPS, { ...(chat ?? FILLED), ...CLAUDE.dark.context, platform: 'mobile' }, { width, height: keeps, touch: true });
  try {
    if (chat) await host.tab.setViewportSize({ width, height });
    else await windowed(host, { width, height });
    await use(host);
    assert.deepEqual(host.seen.errors, []);
  } finally {
    await host.tab.close();
  }
}
const CAPPED = { ...INLINE, containerDimensions: { maxHeight: 600 } };
// The balisong lesson there, one step at a time, past its goal.
async function beginBalisong({ frame, bridge }) {
  await teach(bridge, 'balisong-y2k');
  await opened(frame);
  await press(frame);
}

test('on a phone, one step at a time, Contents closed again leaves the open card where it was, its title in view: in full screen, and in a chat under a cap', { timeout: 120000 }, async () => {
  for (const [size, chat] of [[[390, 700]], [[360, 640]], [[340, 700]], [[420, 600]], [[390, 780], CAPPED]]) {
    await onPhone(size, async (host) => {
      const { tab, frame } = host;
      const where = `${size.join(' by ')}px${chat ? ', in the chat' : ''}`;
      await beginBalisong(host);
      for (const [k, id] of [[4, 'how'], [5, 'you-vs-pro']]) {
        const what = `step ${k}, ${where}`;
        await tapStep(tab, frame, k);
        assert.equal(await at(frame), `step-${id}`, what);
        const before = await titleAt(frame);
        assert.ok(before.title >= before.bar, `${what}: its title is under the head: ${JSON.stringify(before)}`);
        await tapList(tab, frame, true);
        await tapList(tab, frame, false);
        assert.deepEqual(await titleAt(frame), before, `${what}: Contents closed by its button`);
        await tapList(tab, frame, true);
        await tab.keyboard.press('Escape');
        assert.equal((await outline(frame)).contents, null);
        await drawnTwice(frame);
        assert.deepEqual(await titleAt(frame), before, `${what}: closed by Esc`);
      }
      // Further down a card, the student is back at the line they were on. In the chat the head goes with the page, so
      // Contents is opened from as far down as its button still shows.
      await wheel(tab, chat ? 8 : 200, async () => (await titleAt(frame)).title);
      const reading = await titleAt(frame);
      await tapList(tab, frame, true);
      await tapList(tab, frame, false);
      assert.deepEqual(await titleAt(frame), reading, `${where}: further down the card`);
    }, chat);
  }
});

test('on a phone in full screen the settings open in the card’s place, from their top, over Contents or from further down the page; closed again, the card is where it was', { timeout: 120000 }, async () => {
  const open = async (tab, frame, what) => {
    await tapSettings(tab, frame, true);
    await settingsShow(frame, what);
  };
  const close = (tab, frame) => tapSettings(tab, frame, false);
  // One step at a time.
  await onPhone([390, 780], async (host) => {
    const { tab, frame } = host;
    await beginBalisong(host);
    await tapStep(tab, frame, 4);
    const top = await titleAt(frame);
    await tapList(tab, frame, true);
    await open(tab, frame, 'over Contents');
    await close(tab, frame);
    assert.deepEqual(await titleAt(frame), top, 'the card at its top again');
    await wheel(tab, 300, async () => (await titleAt(frame)).title);
    const down = await titleAt(frame);
    await open(tab, frame, 'from further down the card');
    await inChat(tab, 'dark');
    await snap(tab, 'fix-outline-settings-phone');
    await tap(tab, frame.locator('label.seg', { hasText: 'Just check' }), true);
    await until(() => frame.locator('input[name="sure"]:checked').getAttribute('value'), (v) => v === 'off', 'a setting picked there');
    await close(tab, frame);
    assert.deepEqual(await titleAt(frame), down, 'the card as far down as it was');
    // The whole lesson, picked there: they still show, with the keyboard in them, and once they close the card is up.
    await open(tab, frame, 'for the whole lesson');
    await tap(tab, frame.locator('label.seg', { hasText: 'Whole lesson' }), true);
    await until(() => frame.evaluate(() => document.getElementById('nb').classList.contains('whole')), Boolean, 'the whole lesson');
    await settingsShow(frame, 'the whole lesson picked');
    assert.equal(await frame.evaluate(() => document.activeElement.value), 'whole', 'the keyboard is on the setting they picked');
    await close(tab, frame);
    const [card, rest] = [await topOf(frame, 'how'), await restOf(frame)];
    assert.ok(Math.abs(card - rest) < 2, `step 4 is up, just under the head: ${card}px, not ${rest}px`);
  });
  // The whole lesson: they are on the same step, and its card is where it was once the settings close.
  await onPhone([390, 780], async ({ tab, frame, bridge }) => {
    await teachWhole(bridge, 'balisong-y2k');
    await until(() => marksOf(frame), (m) => m.length === 8, 'the whole lesson');
    await wheelToCard(tab, frame, 'how');
    await until(() => hereIn(frame), (k) => k === 4, 'step 4');
    const was = await topOf(frame, 'how');
    for (const [what, list] of [['the whole lesson, at step 4', false], ['the whole lesson, over Contents', true]]) {
      if (list) await tapList(tab, frame, true);
      await open(tab, frame, what);
      assert.equal(await hereIn(frame), 4, `${what}: "you are here" stays on step 4`);
      await close(tab, frame);
      assert.ok(Math.abs((await topOf(frame, 'how')) - was) < 1, `${what}: its card is where it was: ${was}px down the view, then ${await topOf(frame, 'how')}px`);
      assert.equal(await hereIn(frame), 4, what);
    }
  });
  // In a view too low for them the page scrolls, and nothing in them does, with Done in view all the way. A style with a
  // head of another height, picked there, lays them out once: a second time would report a ResizeObserver loop.
  await onPhone([390, 480], async (host) => {
    const { tab, frame } = host;
    await beginBalisong(host);
    const before = await titleAt(frame);
    await open(tab, frame, 'a low view');
    await frame.evaluate(() => addEventListener('error', (e) => console.error(e.message)));
    await frame.locator('#style-pick label.seg', { hasText: 'Bold' }).click();
    await frame.locator('#style-pick label.seg', { hasText: 'Claude' }).click();
    assert.deepEqual(await innerScrolls(frame), [], 'nothing scrolls in itself');
    const about = frame.locator('#about > summary');
    while (!(await onScreen(tab, about)).whole) await wheel(tab, 100, () => frame.evaluate(() => scrollY));
    await tap(tab, about, true);
    await until(() => frame.locator('#about-list dt').count(), (n) => n > 10, 'the rows of About this view');
    assert.deepEqual(await innerScrolls(frame), [], 'nor do the rows of About this view');
    const done = frame.locator('#settings-done');
    assert.ok((await onScreen(tab, done)).whole, 'Done is in view');
    await tap(tab, done, true);
    await drawnTwice(frame);
    assert.deepEqual(await titleAt(frame), before, 'the card is where it was');
  });
  // In a chat under a cap they show from their top too.
  await onPhone([390, 780], async (host) => {
    const { tab, frame } = host;
    await beginBalisong(host);
    await tapStep(tab, frame, 4);
    await tapList(tab, frame, true);
    await tapSettings(tab, frame, true);
    await settingsShow(frame, 'in a chat, over Contents', { done: false });
  }, CAPPED);
});

test('on a phone-wide full screen the keyboard goes through the settings with each stop in view, clear of the head and of their foot, and none on the card they are in the place of; Done, or a key for the next step, takes it to the card', { timeout: 120000 }, async () => {
  // What has the keyboard (its label, for an option), where it is, and whether it shows: nothing is over its middle, and
  // it is clear of the head and the foot, which stick.
  const on = (frame) =>
    frame.evaluate(() => {
      const $ = (id) => document.getElementById(id);
      const part = document.activeElement.closest('label') ?? document.activeElement;
      const r = part.getBoundingClientRect();
      const over = document.elementFromPoint(r.left + r.width / 2, (r.top + r.bottom) / 2);
      const foot = part.closest('.cell, .panel')?.querySelector(':scope > .acts');
      const [from, to] = [$('head').contains(part) ? 0 : $('head').getBoundingClientRect().bottom, !foot || foot.contains(part) ? innerHeight : foot.getBoundingClientRect().top];
      return { what: part.textContent.trim().slice(0, 30) || part.tagName, card: $('cards').contains(part), settings: $('settings').contains(part), shows: part.contains(over) && r.top >= from && r.bottom <= to };
    });
  const host = await openHost(CAPS, { ...FILLED, ...CLAUDE.dark.context }, { width: 390 });
  const { tab, frame, seen } = host;
  const size = (height) => windowed(host, { width: 390, height });
  const openByKey = async () => {
    await frame.locator('#settings-btn').focus();
    await tab.keyboard.press('Enter');
    assert.equal(await frame.locator('#settings').isVisible(), true, 'the settings');
  };
  try {
    await size(480);
    await beginBalisong(host);
    while ((await at(frame)) !== 'step-how') await onward(frame);
    // A view shorter than they are, and one that shows them whole.
    const places = {
      'at the top of the card': () => scrollTo(0, 0),
      'half way down it': () => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) / 2),
    };
    for (const height of [480, 780]) {
      await size(height);
      for (const [place, go] of Object.entries(places)) {
        await frame.evaluate(go);
        const was = await titleAt(frame);
        await openByKey();
        const stops = [];
        for (;;) {
          await tab.keyboard.press('Tab');
          await drawnTwice(frame);
          if (!(await frame.evaluate(() => document.hasFocus() && document.activeElement !== document.body))) break; // out into the chat
          const now = await on(frame);
          const what = `390 by ${height}px, ${place}: ${JSON.stringify(now)}`;
          assert.ok(!now.card, `not on the card; ${what}`);
          if (!now.settings) break;
          assert.ok(now.shows, `it shows; ${what}`);
          stops.push(now.what);
        }
        // A stop for each of the six rows, About this view, Start over and Done.
        assert.ok(stops.length >= 9 && stops.at(-1).startsWith('Done'), `through them all: ${JSON.stringify(stops)}`);
        assert.equal(await frame.locator('#settings').isVisible(), true, 'and they are open still');
        await frame.locator('#settings-btn').click();
        assert.deepEqual(await titleAt(frame), was, `390 by ${height}px, ${place}: closed, the card is where it was`);
      }
    }
    // Done, by a key: the keyboard goes to the card's title. On to the next step from the settings, by its keys: they
    // close, and the keyboard is on that step's title, in view.
    await size(480);
    await frame.evaluate(() => scrollTo(0, 0));
    await openByKey();
    await frame.locator('#settings-done').focus();
    await tab.keyboard.press('Enter');
    for (const [keys, id] of [[null, 'how'], ['Alt+ArrowRight', 'you-vs-pro']]) {
      if (keys) {
        await openByKey();
        await tab.keyboard.press(keys);
      }
      await drawnTwice(frame);
      assert.equal(await at(frame), `step-${id}`);
      const title = await on(frame);
      assert.ok(title.card && title.shows, `${id}: the keyboard on its title, in view: ${JSON.stringify(title)}`);
      assert.equal(await frame.evaluate(() => document.activeElement.matches('.step[data-state="now"] h2')), true);
      assert.equal(await frame.locator('#settings').isVisible(), false);
      assert.equal(await frame.locator('#settings-btn').getAttribute('aria-expanded'), 'false');
    }
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('on a phone in a chat where the page scrolls in its frame, under a cap or at one height, the settings come up when pressed, over Contents too, and "you are here" stays; closed again, the card is where it was', { timeout: 120000 }, async () => {
  const comeUp = async (tab, frame, what) => {
    await tapSettings(tab, frame, true);
    await settingsShow(frame, what, { done: false });
  };
  // The head goes with the page in the chat, so they are opened with it in view: from the page's top, or 8px down.
  const down8 = async (tab, frame) => {
    await wheel(tab, 8, () => frame.evaluate(() => scrollY));
    assert.equal(await frame.evaluate(() => scrollY), 8);
  };
  // The whole lesson, in a chat with no full screen: under a cap it is not offered, and a chat that keeps the frame at
  // one height without saying so shows it scrolling there. A tall one, with step 1's card in view under the goal's, and a
  // lower one, with the goal's alone.
  const whole = { displayMode: 'inline', availableDisplayModes: ['inline'] };
  for (const [height, on, id] of [[1000, 1, 'intro'], [600, 0, 'goal']]) {
    await onPhone([390, height + 44], async ({ tab, frame, bridge }) => {
      await teachWhole(bridge, 'balisong-y2k');
      await until(() => marksOf(frame), (m) => m.length === 8, 'the whole lesson');
      // They pressed in its card, which goes from its place as the settings come up: they are still there.
      await tap(tab, frame.locator(`#${id}-title`), true);
      await down8(tab, frame);
      const was = await topOf(frame, id);
      for (const [how, list, reads] of [['over Contents', true, 0], ['pressed there', false, 0], ['read a little way down', false, 60]]) {
        const what = `the whole lesson at ${height}px, ${how}`;
        if (list) await tapList(tab, frame, true);
        await comeUp(tab, frame, what);
        if (reads && height === 600) await wheel(tab, reads, () => frame.evaluate(() => scrollY));
        assert.equal(await hereIn(frame), on, `${what}: "you are here" stays on the ${id}`);
        if (reads) await frame.evaluate(() => scrollTo(0, 0));
        await tapSettings(tab, frame, false);
        const now = await topOf(frame, id);
        assert.ok(Math.abs(now - was) < 1, `${what}: the card is where it was: ${was}px down the view, then ${now}px`);
        assert.equal(await hereIn(frame), on, what);
      }
      // On to the cards once they are closed, "you are here" goes with the student again.
      await comeUp(tab, frame, 'to go on from');
      await tapSettings(tab, frame, false);
      await wheelToCard(tab, frame, 'move');
      await until(() => hereIn(frame), (k) => k === 3, 'step 3, by the wheel');
    }, whole, height);
  }
  // One step at a time.
  await onPhone([390, 780], async (host) => {
    const { tab, frame } = host;
    await beginBalisong(host);
    await tapStep(tab, frame, 4);
    await down8(tab, frame);
    const down = await titleAt(frame);
    for (const list of [true, false]) {
      const what = `one step at a time${list ? ', over Contents' : ''}`;
      if (list) await tapList(tab, frame, true);
      await comeUp(tab, frame, what);
      await tapSettings(tab, frame, false);
      assert.deepEqual(await titleAt(frame), down, `${what}: the card is as far down as it was`);
    }
    await comeUp(tab, frame, 'before Esc');
    await tab.keyboard.press('Escape');
    await until(() => frame.locator('#settings').isVisible(), (shows) => !shows, 'Esc to close the settings');
    await drawnTwice(frame);
    assert.deepEqual(await titleAt(frame), down, 'closed by Esc: the card is as far down as it was');
    await comeUp(tab, frame, 'before Contents');
    await inChat(tab, 'dark');
    await snap(tab, 'fix-outline-settings-chat');
    // Contents closes them, and closed again, it leaves the card there too.
    await tapList(tab, frame, true);
    assert.equal(await frame.locator('#settings').isVisible(), false);
    await tapList(tab, frame, false);
    assert.deepEqual(await titleAt(frame), down, 'and once the Contents they were closed by is closed');
    // On to the next step from them: its card is at its own top.
    await comeUp(tab, frame, 'before the next step');
    await tab.keyboard.press('Alt+ArrowRight');
    await until(() => at(frame), (id) => id === 'step-you-vs-pro', 'step 5');
    assert.equal(await frame.locator('#settings').isVisible(), false);
    const next = await titleAt(frame);
    assert.ok(next.title >= next.bar && (await frame.evaluate(() => scrollY)) === 0, `step 5 is at its top: ${JSON.stringify(next)}`);
  }, CAPPED);
});

test('on a phone, the settings stay up when the view changes, in the card’s place in each, and leave the card where it was: from the chat to full screen and back, in a wide one, and on a phone turned on its side', { timeout: 180000 }, async () => {
  // holds: whether the browser keeps what shows where it is as something above it comes or goes (scroll anchoring), which
  // not every phone's does. A scroll goes by whole pixels, so after a few the card can be a pixel off.
  const toStep4 = async (host, holds) => {
    await host.frame.addStyleTag({ content: ':root, body::after { scrollbar-width: none !important; }' }); // as a phone has it
    await beginBalisong(host);
    await tapStep(host.tab, host.frame, 4);
    if (!holds) await host.frame.evaluate(() => (document.documentElement.style.overflowAnchor = 'none'));
  };
  // Further down its card: gives what checks that it is there still.
  const reading = async ({ tab, frame }) => {
    await wheel(tab, 150, () => topOf(frame, 'how'));
    const was = await topOf(frame, 'how');
    return async (what) => {
      await drawnTwice(frame);
      const now = await topOf(frame, 'how');
      assert.ok(Math.abs(now - was) < 2, `${what}: the card is where it was: ${was}px down the view, then ${now}px`);
    };
  };
  const filled = (tab) => until(() => frameHeight(tab), (h) => h === tab.viewportSize().height, 'the frame to fill the screen');
  const inTheChat = (tab) => until(() => frameHeight(tab), (h) => h === 600, 'the frame back in the chat');
  for (const holds of [true, false]) {
    const browser = holds ? '' : ', in a browser that does not hold the page';
    await onPhone([390, 780], async (host) => {
      const { tab, frame } = host;
      await toStep4(host, holds);
      // Opened in the chat and closed in full screen: the card is at its top, as it was.
      const top = (await outline(frame)).card;
      const place = async (what) => {
        const { settings } = await outline(frame);
        for (const edge of ['left', 'top', 'right']) assert.ok(Math.abs(settings[edge] - top[edge]) < 1, `${what}: the settings' ${edge} edge is where the card's was`);
      };
      await tapSettings(tab, frame, true);
      await settingsShow(frame, 'in the chat', { done: false });
      await place('in the chat');
      await tap(tab, frame.locator('#full-btn'), true);
      await filled(tab);
      await settingsShow(frame, `then in full screen${browser}`);
      await place('in full screen');
      await tapSettings(tab, frame, false);
      assert.ok(Math.abs((await outline(frame)).card.top - top.top) < 1, 'the card is at its top');
      // Opened there, further down the card, and closed back in the chat.
      const stays = await reading(host);
      await tapSettings(tab, frame, true);
      await settingsShow(frame, `opened there${browser}`);
      await tap(tab, frame.locator('#full-btn'), true);
      await inTheChat(tab);
      await settingsShow(frame, `back in the chat${browser}`, { done: false });
      await tapSettings(tab, frame, false);
      await stays(`back in the chat, the settings closed${browser}`);
    }, CAPPED);
    // Turned on its side, in full screen, where the steps are down the side.
    await onPhone([390, 780], async (host) => {
      const { tab, frame } = host;
      await toStep4(host, holds);
      const stays = await reading(host);
      await tapSettings(tab, frame, true);
      await windowed(host, { width: 780, height: 390 });
      await setWidth(tab, frame, 780);
      await until(async () => (await outline(frame)).mode, (mode) => mode === 'strip', 'the rail');
      assert.ok((await outline(frame)).settings.top >= 0, 'the settings are in view, from their top');
      await tapSettings(tab, frame, false);
      await stays(`turned on its side, the settings closed${browser}`);
    });
    // To full screen on a screen wide enough for the rail: they are in the card's place there.
    await onPhone([560, 780], async (host) => {
      const { tab, frame, bridge, setContext } = host;
      await toStep4(host, holds);
      await tapSettings(tab, frame, true);
      bridge.onrequestdisplaymode = async ({ mode }) => {
        await tab.setViewportSize({ width: 700, height: 600 });
        await setWidth(tab, frame, 700);
        setContext({ displayMode: mode });
        return { mode };
      };
      await tap(tab, frame.locator('#full-btn'), true);
      await until(async () => (await outline(frame)).mode, (mode) => mode === 'strip', 'the rail');
      await drawnTwice(frame);
      const { settings, box } = await outline(frame);
      assert.ok(settings.top >= 0 && settings.left > box.right, `the settings are in view in a wide full screen, from their top, beside the rail: ${JSON.stringify({ settings, box })}`);
      await tapSettings(tab, frame, false);
      const { card } = await outline(frame);
      for (const edge of ['left', 'top', 'right']) assert.ok(Math.abs(card[edge] - settings[edge]) < 1, `the card is back in their place: ${JSON.stringify({ card, settings })}`);
    }, CAPPED);
  }
  // A new lesson that comes while they are open closes them and starts afresh. In it they leave the card where the
  // student has it.
  await onPhone([390, 780], async (host) => {
    const { tab, frame } = host;
    await toStep4(host, true);
    await tapSettings(tab, frame, true);
    await teach(host.bridge, 'balisong-y2k');
    await until(() => at(frame), (id) => id === 'step-goal', 'the new lesson');
    assert.equal(await frame.locator('#settings').isVisible(), false);
    const first = await titleAt(frame);
    assert.ok((await frame.evaluate(() => scrollY)) === 0 && first.title >= first.bar, `from its top: ${JSON.stringify(first)}`);
    await press(frame);
    await tapStep(tab, frame, 4);
    const stays = await reading(host);
    await tapSettings(tab, frame, true);
    await tapSettings(tab, frame, false);
    await stays('in the next lesson');
  });
});
