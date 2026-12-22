// node --test page-tests/host-fix-outline.js
//
// The outline of steps and its strip, as the walk of the merged page asked: always whole and never a sliver, whatever
// is open above them; in the chat the strip does not scroll inside itself, and the ends that say how many more steps
// there are open the outline at those steps; the outline opens beside the card only where both have their room, and
// over it elsewhere; and it keeps out of the way of the card, the run and the settings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { useHost, results, client, load, openHost as open, until, now, press, opened, at, setWidth, shoot, SHOTS } from './harness.js';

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

// The outline as the student sees it. box, button, card: where they are in the frame's view (null where not shown).
// current: the number or the row of the step you are on, and whether it shows whole: inside the box, inside the part
// of its list in sight, and inside the frame's view. strip: the numbers that show, and the ends that say how many more.
const outline = (frame) =>
  frame.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    const shows = (e) => Boolean(e) && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    const rect = (e) => {
      if (!shows(e)) return null;
      const r = e.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    };
    const mode = $('nb').dataset.outline ?? null;
    const list = shows($('step-map')) ? $('step-map') : $('chips');
    const here = list.querySelector('[aria-current="step"]');
    const whole = (e) => {
      if (!shows(e)) return false;
      const r = e.getBoundingClientRect();
      const inside = [list, $('ol-box')].map((b) => b.getBoundingClientRect());
      return inside.every((b) => r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5) && r.top >= -0.5 && r.bottom <= innerHeight + 0.5;
    };
    const chips = [...document.querySelectorAll('#chips .chip')];
    const more = [...document.querySelectorAll('#ol-box .more')].filter(shows);
    return {
      mode,
      open: $('map-btn').getAttribute('aria-expanded') === 'true',
      box: rect($('ol-box')),
      button: rect($('map-btn')),
      card: rect(document.querySelector('.step[data-state="now"] .cell')),
      inert: $('cards').inert,
      dim: Number(getComputedStyle($('cards')).opacity),
      settings: shows($('settings')),
      list: shows($('step-map')),
      strip: shows($('chips')),
      current: here ? { whole: whole(here), rect: rect(here) } : null,
      scrolls: { chips: $('chips').scrollHeight - $('chips').clientHeight, rows: $('step-map').scrollHeight - $('step-map').clientHeight },
      chips: chips.map((c) => ({ n: c.textContent, shown: shows(c), here: c.getAttribute('aria-current') === 'step' })),
      more: more.map((m) => ({ text: m.textContent, top: m.getBoundingClientRect().top, label: m.getAttribute('aria-label') })),
      rows: [...document.querySelectorAll('#map-list .map-row')].map((b) => ({
        here: b.getAttribute('aria-current') === 'step',
        ring: b.querySelector('.n').className.replace(/^n\s*/, ''),
        summary: shows(b.querySelector('.s')) ? b.querySelector('.s').textContent : null,
      })),
    };
  });
const toggle = (frame) => frame.locator('#map-btn');
// To step k (0 is the goal), as a student would: its row where the outline is open, else its number in the strip, else
// (a number the strip leaves out) its row in the outline, opened for it.
async function goTo(frame, k) {
  if (await frame.locator('#step-map').isVisible()) return frame.locator('#map-list .map-row').nth(k).click();
  const chip = frame.locator('#chips .chip').nth(k);
  if (await chip.isVisible()) return chip.click();
  await toggle(frame).click();
  await frame.locator('#map-list .map-row').nth(k).click();
}
// Where a part of the page is on the screen, and whether it shows whole there: clear of the faded ends of the box of
// numbers or rows it is in, inside the frame's view, and on the screen.
async function onScreen(tab, part) {
  const f = await tab.locator('#f').boundingBox();
  const r = await part.evaluate((e) => {
    const b = e.getBoundingClientRect();
    const box = e.closest('#step-map, #chips');
    const o = box?.getBoundingClientRect();
    const fade = (v) => (box ? parseFloat(getComputedStyle(box).getPropertyValue(v)) || 0 : 0);
    const clear = !box || (b.top >= o.top + fade('--above') - 0.5 && b.bottom <= o.bottom - fade('--below') + 0.5);
    return { left: b.left, top: b.top, right: b.right, bottom: b.bottom, clear: clear && b.top >= -0.5 && b.bottom <= innerHeight + 0.5 };
  });
  return { x: f.x + (r.left + r.right) / 2, y: f.y + (r.top + r.bottom) / 2, whole: r.clear && f.y + r.top >= 0 && f.y + r.bottom <= tab.viewportSize().height };
}
// A tap on a part of the page where it is on the screen (a click, with a mouse), as a student would: nothing scrolls to
// reach it, so it has to show whole first.
async function tap(tab, part, touch) {
  const p = await onScreen(tab, part);
  assert.ok(p.whole, `it shows whole, to tap: ${JSON.stringify(p)}`);
  if (touch) await tab.touchscreen.tap(p.x, p.y);
  else await tab.mouse.click(p.x, p.y);
}
// The numbers in the strip the ends count: past its last number that shows (below), or before its first (above).
const counted = async (frame) => {
  const chips = (await outline(frame)).chips;
  const first = chips.findIndex((c) => c.shown);
  const last = chips.findLastIndex((c) => c.shown);
  return { above: chips.map((_, k) => k).slice(0, first), below: chips.map((_, k) => k).slice(last + 1) };
};
// The rows that show whole in the outline, once the frame holds its box, and the one the keyboard is on.
async function rowsInView(tab, frame) {
  await until(() => frame.evaluate(() => document.getElementById('ol-box').getBoundingClientRect().bottom - innerHeight), (past) => past <= 0.5, 'the frame to hold the outline');
  const rows = frame.locator('#map-list .map-row');
  const whole = [];
  for (let k = 0; k < (await rows.count()); k++) if ((await onScreen(tab, rows.nth(k))).whole) whole.push(k);
  return { whole, focus: await frame.evaluate(() => [...document.querySelectorAll('#map-list .map-row')].indexOf(document.activeElement)) };
}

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

// The height the page last asked for, once it is what the open card needs and no more.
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
// The long lesson open in the frame with every question and problem skipped, so each comes back on a review card, and
// the student on the first of them. At least 760px wide, where the strip shows.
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

test('with the settings and About this view open, the outline keeps its room: its button and the step you are on show, beside the chat and in it', { timeout: 120000 }, async () => {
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
      // Down to the card, where the outline is beside it.
      await frame.evaluate(() => scrollTo(0, document.querySelector('.step[data-state="now"]').getBoundingClientRect().top + scrollY - 20));
      await until(() => frame.evaluate(() => scrollY), (y) => y > 0, 'the page to scroll to the card');
      const o = await outline(frame);
      assert.equal(o.mode, closed.mode, what);
      assert.ok(o.box.height >= Math.min(closed.box.height, 140), `${what}: the box keeps its room (${Math.round(o.box.height)}px, was ${Math.round(closed.box.height)}px)`);
      assert.ok(o.button.top >= o.box.top - 0.5 && o.button.bottom <= o.box.bottom + 0.5, `${what}: its button is inside it: ${JSON.stringify({ button: o.button, box: o.box })}`);
      assert.ok(o.current.whole, `${what}: the step you are on shows whole: ${JSON.stringify(o.current)}`);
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

test('in the chat under a cap, opening the settings on a step that fits keeps the title row in view and says nothing about room; a step that does not fit still says so', { timeout: 90000 }, async () => {
  for (const cap of [500, 600]) {
    const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context, containerDimensions: { maxHeight: cap } }, { width: 717 });
    try {
      await teach(bridge, 'quicksort');
      await opened(frame);
      await press(frame);
      assert.equal(await at(frame), 'step-idea');
      await until(() => frameHeight(tab), (h) => h > 0 && h <= cap, 'the frame to fit');
      const room = () => frame.evaluate(() => !document.getElementById('room').hidden);
      assert.equal(await room(), false, `${cap}: the note fits`);
      await frame.locator('#settings-btn').click();
      await until(() => frameHeight(tab), (h) => h === cap, 'the frame to be as tall as the cap');
      const view = await frame.evaluate(() => ({ y: scrollY, button: document.getElementById('settings-btn').getBoundingClientRect().top, title: document.getElementById('title').getBoundingClientRect().top }));
      assert.equal(await room(), false, `${cap}: the step still fits, so no line asks for more room`);
      assert.equal(view.y, 0, `${cap}: the page did not scroll`);
      assert.ok(view.button >= 0 && view.title >= 0, `${cap}: the title row and the settings button are in view: ${JSON.stringify(view)}`);
      if (cap === 600) {
        await inChat(tab, 'dark');
        await shoot(tab, frame, 'fix-outline-settings');
      }
      await frame.locator('#settings-btn').click();
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
  // The run is taller than a 500px cap: the line says so with the settings closed, and still with them open.
  const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context, containerDimensions: { maxHeight: 500 } }, { width: 717 });
  try {
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    await press(frame);
    assert.equal(await at(frame), 'step-run');
    const room = () => frame.evaluate(() => !document.getElementById('room').hidden);
    await until(room, Boolean, 'the line for a step that needs more room');
    await frame.locator('#settings-btn').click();
    await until(() => frame.locator('#settings').isVisible(), Boolean, 'the settings');
    assert.equal(await room(), true, 'the run still needs more room');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('one layer at a time: the settings close the outline opened over the card, and the outline closes the settings; beside the card it stays', { timeout: 90000 }, async () => {
  {
    const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context }, { width: 717 });
    try {
      await teach(bridge, 'quicksort');
      await opened(frame);
      await press(frame);
      await toggle(frame).click();
      assert.equal((await outline(frame)).mode, 'over');
      await frame.locator('#settings-btn').click();
      const o = await outline(frame);
      assert.deepEqual([o.mode, o.open, o.inert, o.settings], ['strip', false, false, true], 'the settings open, and the outline over the card closes');
      await toggle(frame).click();
      const back = await outline(frame);
      assert.deepEqual([back.mode, back.settings], ['over', false], 'the outline opens, and the settings close');
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
  {
    // Beside the card the outline is not over anything: the settings leave it open, and the choice as it was.
    const host = await openHost(CAPS, { ...FILLED, ...CLAUDE.dark.context }, { width: 1200 });
    const { tab, frame, bridge, seen } = host;
    try {
      await windowed(host, { width: 1200, height: 800 });
      await teach(bridge, 'quicksort');
      await opened(frame);
      await press(frame);
      assert.equal((await outline(frame)).mode, 'side');
      await frame.locator('#settings-btn').click();
      assert.deepEqual([(await outline(frame)).mode, (await outline(frame)).settings], ['side', true]);
      await frame.locator('#settings-btn').click();
      await press(frame);
      assert.equal((await outline(frame)).mode, 'side', 'still open on the next step');
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
  {
    // On a phone the list is in place of the card: the settings close it too.
    const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context, platform: 'mobile' }, { width: 390, touch: true });
    try {
      await teach(bridge, 'quicksort');
      await opened(frame);
      await press(frame);
      await frame.locator('#segs').click();
      assert.equal((await outline(frame)).list, true);
      await frame.locator('#settings-btn').click();
      const o = await outline(frame);
      assert.deepEqual([o.list, o.settings, o.card !== null], [false, true, true], 'the list closes, and the card is back under the settings');
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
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

test('while the run plays the outline stays put: a press on a row or on its button works, the keyboard stays on a row, rows scrolled away stay there; the run stops when its step is left', { timeout: 120000 }, async () => {
  const host = await openHost(CAPS, { ...FILLED, ...CLAUDE.dark.context }, { width: 1200 });
  const { tab, frame, bridge, seen } = host;
  try {
    // A short window, so the rows scroll in their box.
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
    const goal = frame.locator('#map-list .map-row').first();
    await goal.focus();
    await after(2);
    assert.equal(await frame.evaluate(() => document.activeElement.matches('#map-list li:first-child .map-row')), true, 'the keyboard is still on the row');
    // Rows scrolled to the end stay there.
    const end = await frame.evaluate(() => {
      const list = document.getElementById('step-map');
      list.scrollTop = list.scrollHeight;
      return list.scrollTop;
    });
    assert.ok(end > 0, 'the rows scroll in a window this short');
    await after(2);
    assert.equal(await frame.evaluate(() => document.getElementById('step-map').scrollTop), end, 'the rows stay where the student scrolled them');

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
    await frame.evaluate(() => (document.getElementById('step-map').scrollTop = 0));
    await hold(frame.locator('#map-list .map-row').nth(1));
    assert.equal(await at(frame), 'step-idea', 'the row held through a move opens its step');
    // Left, the run stops where it was.
    assert.equal(await frame.locator('#step-run .algo-controls button').nth(2).textContent(), 'Play', 'the run stopped when its step was left');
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
    // The student folds it and opens it again: their choice is "open".
    await toggle(frame).click();
    await toggle(frame).click();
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
    const steady = async (width, mode) => {
      await setWidth(tab, frame, width);
      const steps = await walk();
      const what = `${width}px, ${mode}: ${JSON.stringify(steps)}`;
      assert.ok(steps.some((s) => s.bar > 0), `the run makes the page scroll: ${what}`);
      assert.deepEqual(steps.map((s) => s.mode), steps.map(() => mode), `the outline is the same on every step: ${what}`);
      if (mode === 'side') assert.ok(steps.every((s) => s.card + s.bar >= 520), `520px for the card but for the scrollbar: ${what}`);
      // The column stays where it is. Only where it fills the frame does the scrollbar take from its right side.
      assert.deepEqual(steps.map((s) => s.left), steps.map(() => steps[0].left), `the card starts at the same place on every step: ${what}`);
      if (width >= 1200) assert.deepEqual(steps.map((s) => s.card), steps.map(() => steps[0].card), `and is as wide: ${what}`);
    };
    // From 928px the card has its 520px beside the outline without a scrollbar, and on the run the scrollbar takes up
    // to 15px of it: the outline stays beside the card on every step there.
    for (const [width, mode] of [[755, 'strip'], [930, 'side'], [936, 'side'], [942, 'side'], [1200, 'side'], [1280, 'side']]) await steady(width, mode);
    // Folded, the column is narrower than the frame from about 900px.
    await toggle(frame).click();
    for (const width of [920, 942, 1280]) await steady(width, 'strip');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('in full screen a step shorter than the frame has the page’s own colour out to its right edge, in a style with a page of its own', { timeout: 120000 }, async () => {
  for (const [look, style] of [['light', 'terminal'], ['dark', 'editorial']]) {
    const host = await openHost(CAPS, { ...FILLED, ...CLAUDE[look].context }, { width: 1280 });
    const { tab, frame, bridge, seen } = host;
    try {
      await windowed(host, { width: 1280, height: 800 });
      await inChat(tab, look);
      await teach(bridge, 'quicksort');
      await opened(frame);
      await press(frame);
      await frame.locator('#settings-btn').click();
      await frame.locator('#style-pick').selectOption(style);
      await frame.locator('#settings-btn').click();
      await frame.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn))));
      const page = await frame.evaluate(() => ({ paint: document.documentElement.dataset.paint, past: document.documentElement.scrollHeight - innerHeight }));
      assert.deepEqual(page, { paint: 'solid', past: 0 }, `${style} in a ${look} chat: a page of its own, and step 1 fits the frame`);
      // Right of the column, the last 80px of the frame: the page's colour 20 to 50px from the edge, and in the last
      // 15px, where a scrollbar's kept room would show the chat behind the frame.
      const shot = pixels(await tab.screenshot({ clip: { x: 1200, y: 300, width: 80, height: 40 }, scale: 'css' }));
      const inner = colourOf(shot, [30, 60], [0, 40]);
      const edge = colourOf(shot, [65, 80], [0, 40]);
      assert.ok(near(edge, inner, 6), `${style} in a ${look} chat: the right edge is the page’s colour ${inner}, not ${edge}`);
      assert.ok(!near(edge, rgb(CLAUDE[look].chat), 40), `${style} in a ${look} chat: not the chat’s ${CLAUDE[look].chat}`);
      if (look === 'light') await snap(tab, 'fix-outline-edge');
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('an outline opened over the card goes beside it once the frame has room, from the strip and from a phone’s list', { timeout: 90000 }, async () => {
  const host = await openHost(CAPS, { ...FILLED, ...CLAUDE.dark.context }, { width: 1200 });
  const { tab, frame, bridge, seen } = host;
  try {
    await windowed(host, { width: 1200, height: 800 });
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    // Folded at 1200px, the choice is kept as folded.
    await toggle(frame).click();
    assert.equal((await outline(frame)).mode, 'strip');
    await setWidth(tab, frame, 700);
    await toggle(frame).click();
    assert.equal((await outline(frame)).mode, 'over');
    await setWidth(tab, frame, 1200);
    const wide = await outline(frame);
    assert.deepEqual([wide.mode, wide.open, wide.inert, wide.dim], ['side', true, false, 1], 'beside the card, which is usable again');
    // From a phone's list: over the card while there is no room beside it, then beside it.
    await toggle(frame).click();
    await setWidth(tab, frame, 480);
    await frame.locator('#segs').click();
    assert.equal((await outline(frame)).list, true);
    await setWidth(tab, frame, 800);
    assert.equal((await outline(frame)).mode, 'over', 'no room beside the card at 800px');
    await setWidth(tab, frame, 1200);
    const again = await outline(frame);
    assert.deepEqual([again.mode, again.inert], ['side', false]);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('one break point at 600px: the bar or the outline shows at any width, and the title stays while the outline does', { timeout: 90000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context }, { width: 600 });
  try {
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    const shown = () =>
      frame.evaluate(() => {
        const shows = (id) => document.getElementById(id).getClientRects().length > 0;
        return { outline: document.getElementById('nb').dataset.outline ?? null, strip: shows('chips'), segs: shows('segs'), back: shows('prev'), title: shows('title-block') };
      });
    assert.deepEqual(await shown(), { outline: 'strip', strip: true, segs: false, back: false, title: true }, 'at 600px: the strip, beside the title');
    await setWidth(tab, frame, 599);
    assert.deepEqual(await shown(), { outline: null, strip: false, segs: true, back: true, title: false }, 'at 599px: the phone’s bar, and the step gets the room');
    // A host page zoomed, as a browser zooms it, gives the frame a width between the two.
    for (const zoom of [1.1, 1.25, 1.5]) {
      await tab.evaluate((z) => {
        document.body.style.zoom = String(z);
        document.getElementById('f').style.width = '599.5px';
      }, zoom);
      await frame.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn))));
      const s = await until(shown, (x) => x.strip || x.segs, `zoom ${zoom}: the bar or the strip`);
      assert.ok(s.strip !== s.segs, `zoom ${zoom}: one of them: ${JSON.stringify(s)}`);
      assert.equal(s.back, s.segs, `zoom ${zoom}: the phone’s arrows come with its bar`);
    }
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('the outline opens beside the card only with its full 320px and a 520px card, with a summary on every row, on every step; narrower it opens over the card', { timeout: 120000 }, async () => {
  {
    const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context }, { width: 760 });
    try {
      await teach(bridge, 'quicksort');
      await opened(frame);
      await press(frame);
      await toggle(frame).click();
      const o = await outline(frame);
      assert.equal(o.mode, 'over', 'at 760px in the chat there is no room beside the card');
      assert.ok(Math.abs(o.box.width - 320) < 1 && o.rows.every((r) => r.summary), 'over it, the outline is 320px wide, with every summary');
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
  for (const [width, height, mode] of [[900, 800, 'over'], [1000, 800, 'side'], [1050, 1080, 'side']]) {
    const host = await openHost(CAPS, { ...FILLED, ...CLAUDE.dark.context }, { width });
    const { tab, frame, bridge, seen } = host;
    try {
      await windowed(host, { width, height });
      await teach(bridge, 'quicksort');
      await opened(frame);
      await press(frame);
      if ((await outline(frame)).mode === 'strip') await toggle(frame).click();
      for (const k of [1, 3]) {
        if (mode === 'side') await goTo(frame, k);
        const o = await outline(frame);
        assert.equal(o.mode, mode, `${width}px, step ${k}`);
        assert.ok(Math.abs(o.box.width - 320) < 1, `${width}px: the outline is 320px wide: ${o.box.width}`);
        assert.equal(o.rows.filter((r) => r.summary).length, o.rows.length, `${width}px, step ${k}: a summary on every row`);
        if (mode === 'side') {
          assert.ok(o.card.width >= 520, `${width}px: the card is ${o.card.width}px wide`);
          assert.ok(o.scrolls.rows <= 1, `${width}px, step ${k}: every row shows, with nothing to scroll`);
          assert.equal(await frame.evaluate(() => document.getElementById('step-map').offsetWidth - document.getElementById('step-map').clientWidth), 0, `${width}px, step ${k}: no scrollbar on the rows`);
        }
        if (mode === 'over') break;
      }
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('inline, an outline open beside the card makes the frame as tall as its rows need, and folded the frame fits the card again', { timeout: 90000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context }, { width: 1000 });
  try {
    await teach(bridge, 'quicksort');
    await opened(frame);
    await press(frame);
    const short = await fitted(frame, seen);
    await toggle(frame).click();
    assert.equal((await outline(frame)).mode, 'side');
    await until(() => frame.evaluate(() => document.getElementById('step-map').scrollHeight - document.getElementById('step-map').clientHeight), (px) => px <= 1, 'every row to show');
    await until(() => frameHeight(tab), (h) => h >= short.asked + 40, 'the frame to grow for the rows');
    const o = await outline(frame);
    assert.ok(o.box.bottom <= (await frameHeight(tab)), 'the outline is inside the frame');
    await toggle(frame).click();
    const back = await fitted(frame, seen);
    assert.ok(Math.abs(back.asked - short.asked) <= 2, `folded, the frame fits the card again: ${back.asked}px, was ${short.asked}px`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('in the chat the strip does not scroll: it shows the numbers round the step you are on and, at an end with more, how many more, which opens the outline', { timeout: 240000 }, async () => {
  const long = await longLesson();
  for (const [touch, look] of [[false, 'dark'], [true, 'light']]) {
    const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE[look].context }, { width: 760, touch });
    try {
      await inChat(tab, look);
      await skipThrough(bridge, frame, long);
      const total = 24; // the goal, 12 steps, 10 review cards and the recap
      const strip = async (what, ends) => {
        const fit = await fitted(frame, seen);
        const o = await outline(frame);
        assert.equal(o.mode, 'strip', what);
        assert.equal(o.chips.length, total, what);
        assert.equal(o.scrolls.chips, 0, `${what}: the numbers do not scroll in the strip, by a pixel either (a swipe that starts on it would stop there)`);
        assert.ok(o.box.bottom <= fit.needs, `${what}: the strip ends inside the page`);
        assert.ok(o.current.whole, `${what}: the number of the step you are on shows whole`);
        const shown = o.chips.filter((c) => c.shown);
        assert.ok(shown.length >= 3, `${what}: ${shown.length} numbers show`);
        const first = o.chips.findIndex((c) => c.shown);
        assert.deepEqual(o.chips.map((c) => c.shown), o.chips.map((_, k) => k >= first && k < first + shown.length), `${what}: the numbers that show are side by side`);
        const hidden = { above: first, below: total - first - shown.length };
        assert.deepEqual(o.more.map((m) => m.text), [hidden.above ? `+${hidden.above}` : null, hidden.below ? `+${hidden.below}` : null].filter(Boolean), `${what}: how many more at each end`);
        assert.deepEqual({ above: hidden.above > 0, below: hidden.below > 0 }, ends, what);
        return o;
      };
      await strip('on a review card', { above: true, below: true });
      if (touch) await shoot(tab, frame, 'fix-outline-light');
      await goTo(frame, 1);
      await strip('on the first step', { above: false, below: true });
      if (!touch) await shoot(tab, frame, 'fix-outline');
      // The end that says how many more opens the outline over the card, with every step to pick, at the end of the
      // rows: the recap shows, and as many of the steps the end counts as the box has room for. Two taps, nothing
      // scrolled.
      const { below } = await counted(frame);
      await tap(tab, frame.locator('#more-down'), touch);
      const opened = await outline(frame);
      assert.deepEqual([opened.mode, opened.rows.length], ['over', total]);
      const shown = await rowsInView(tab, frame);
      assert.equal(shown.whole.at(-1), total - 1, `the recap shows: ${JSON.stringify(shown)}`);
      const fits = below.filter((k) => shown.whole.includes(k));
      assert.ok(fits.length === below.length || fits.length >= 5, `the steps the end counts show, as many as the box has room for: ${JSON.stringify({ below, ...shown })}`);
      assert.equal(shown.focus, fits[0], 'the keyboard on the first of them that shows');
      await tap(tab, frame.locator('#map-list .map-row').nth(total - 1), touch);
      assert.equal(await at(frame), 'step-recap', 'the recap, two taps away');
      await strip('on the recap', { above: true, below: false });
      // And the end above opens the rows at their start, with the goal.
      const { above } = await counted(frame);
      await tap(tab, frame.locator('#more-up'), touch);
      const top = await rowsInView(tab, frame);
      assert.equal(top.whole[0], 0, `the goal shows: ${JSON.stringify(top)}`);
      const fitsUp = above.filter((k) => top.whole.includes(k));
      assert.ok(fitsUp.length === above.length || fitsUp.length >= 5, `the steps the end counts show, as many as the box has room for: ${JSON.stringify({ above, ...top })}`);
      assert.equal(top.focus, fitsUp.at(-1), 'the keyboard on the last of them that shows');
      await tap(tab, frame.locator('#map-list .map-row').nth(2), touch);
      assert.equal(await at(frame), `step-${long.lesson.blocks[1].id}`, 'step 2, two taps away');
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('an end of the strip opens the outline at the steps it counts: tapped, with nothing scrolled, they show, and the next tap opens one', { timeout: 240000 }, async () => {
  const long = await longLesson();
  let ups = 0; // how many times the end above was tried: only where the strip has one on the recap
  // The owner's chat (717px) with balisong, 6 steps (8 rows, with the goal and the recap): a mouse, and a touch screen
  // (numbers 44px apart). The 12-step lesson at 760px with Larger text, and on a touch screen.
  for (const [name, width, touch, text] of [['balisong', 717, false, null], ['balisong', 717, true, null], ['long', 760, false, 'larger'], ['long', 760, true, null]]) {
    const what = `${name} at ${width}px${touch ? ', touch' : ''}${text ? `, ${text} text` : ''}`;
    const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context }, { width, touch });
    try {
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
      const total = await rows.count();
      // Step 2, from its number in the strip.
      await tap(tab, frame.locator('#chips .chip').nth(2), touch);
      await fitted(frame, seen);
      const { above, below } = await counted(frame);
      assert.ok(below.length > 0, `${what}: the strip leaves out steps below: ${JSON.stringify({ above, below })}`);
      // The end below: the rows open at their end, with the steps it counts, or as many as the box has room for.
      const opens = async (end, hidden) => {
        await tap(tab, frame.locator(end), touch);
        const o = await outline(frame);
        assert.equal(o.mode, 'over', `${what}: over the card`);
        const shown = await rowsInView(tab, frame);
        const ends = end === '#more-down' ? [shown.whole.at(-1), total - 1] : [shown.whole[0], 0];
        assert.equal(ends[0], ends[1], `${what}, ${end}: the ${end === '#more-down' ? 'recap' : 'goal'} shows: ${JSON.stringify(shown)}`);
        const fits = hidden.filter((k) => shown.whole.includes(k));
        assert.ok(fits.length >= Math.min(hidden.length, 5), `${what}, ${end}: the steps it counts show: ${JSON.stringify({ hidden, ...shown })}`);
        assert.equal(shown.focus, end === '#more-down' ? fits[0] : fits.at(-1), `${what}, ${end}: the keyboard on the one nearest the strip’s numbers that shows`);
        return { fits, shown };
      };
      const down = await opens('#more-down', below);
      if (name === 'balisong') assert.deepEqual(down.fits, below, `${what}: every step the end counts shows`);
      if (name === 'balisong' && !touch) await snap(tab, 'fix-outline-more');
      if (!touch) {
        // Esc gives the keyboard back to the end it came from, there still once the frame fits the card again, and
        // Enter there opens the rows the same way.
        await tab.keyboard.press('Escape');
        await fitted(frame, seen);
        assert.equal(await frame.evaluate(() => document.activeElement.id), 'more-down', `${what}: Esc, back to the end`);
        await tab.keyboard.press('Enter');
        assert.deepEqual((await rowsInView(tab, frame)).whole, down.shown.whole, `${what}: Enter opens the same rows`);
      }
      await tap(tab, rows.nth(total - 1), touch);
      assert.equal(await at(frame), 'step-recap', `${what}: the recap, two taps away`);
      // On the recap, the end above, where the strip has one: the rows open at their start, with the goal.
      await fitted(frame, seen);
      const back = await counted(frame);
      if (back.above.length) {
        ups += 1;
        const up = await opens('#more-up', back.above);
        await tap(tab, rows.nth(up.fits[0]), touch);
        assert.equal(await at(frame), up.fits[0] ? `step-${(name === 'balisong' ? results['balisong-y2k'].args.lesson : long.lesson).blocks[up.fits[0] - 1].id}` : 'step-goal', `${what}: two taps away`);
      }
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
  assert.ok(ups > 0, 'the end above was tried too');
});

test('opened beside the card from an end of the strip, the rows go back to keeping the step you are on in view once the student moves', { timeout: 120000 }, async () => {
  const long = await longLesson();
  const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context }, { width: 930 });
  try {
    await tab.setViewportSize({ width: 1280, height: 1000 });
    await bridge.sendToolInput({ arguments: long.args });
    await bridge.sendToolResult(long.taught);
    await opened(frame);
    await press(frame);
    await tap(tab, frame.locator('#chips .chip').nth(2), false);
    await fitted(frame, seen);
    // Folded at 930px in the chat, with more numbers than fit beside the card: the end below opens the outline beside
    // it, at the end of its rows.
    assert.equal((await outline(frame)).mode, 'strip');
    await tap(tab, frame.locator('#more-down'), false);
    assert.equal((await outline(frame)).mode, 'side');
    const total = await frame.locator('#map-list .map-row').count();
    assert.ok(!(await rowsInView(tab, frame)).whole.includes(2), 'the rows at their end, past step 2');
    // On to step 3 and back to step 2 by their rows: each time, the row of the step you are on shows.
    await tap(tab, frame.locator('#map-list .map-row').nth(total - 1), false);
    assert.equal(await at(frame), 'step-recap');
    for (const k of [3, 2]) {
      const row = frame.locator('#map-list .map-row').nth(k);
      if (!(await onScreen(tab, row)).whole) await row.scrollIntoViewIfNeeded();
      await row.click();
      assert.equal(await at(frame), `step-${long.lesson.blocks[k - 1].id}`);
      assert.ok((await onScreen(tab, frame.locator('#map-list [aria-current="step"]'))).whole, `step ${k}: its row shows`);
    }
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('the run’s two columns go by the card’s width: one beside an open outline, two in a wide card', { timeout: 90000 }, async () => {
  const columns = (frame) => frame.evaluate(() => getComputedStyle(document.querySelector('.step[data-state="now"] .algo')).gridTemplateColumns.split(' ').length);
  for (const [width, mode, n] of [[1000, 'side', 1], [1200, 'side', 2], [1200, 'strip', 2]]) {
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
      if (width === 1000) {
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
    const lesson = { ...results.quicksort.result.structuredContent.lesson, pace: 'page' };
    const marks = async () => (await outline(frame)).rows.map((r) => (r.here ? 'here' : r.ring));
    const start = async () => {
      await frame.evaluate(() => scrollTo(0, 0));
      await bridge.sendToolResult(withLesson('quicksort', lesson));
      await until(marks, (m) => m.length === 7 && m[0] === 'here', 'the whole lesson, from its top');
      assert.equal((await outline(frame)).mode, 'side');
      assert.equal(await frame.evaluate(() => scrollY), 0);
    };
    await start();
    assert.deepEqual(await marks(), ['here', 'todo', 'todo', 'todo', 'todo', 'todo', 'todo'], 'on first sight the goal is where you are, and no step is done');
    // The wheel, down the page: "you are here" goes with the card at the top of the view, and the cards it passes are
    // read. The run has a result of its own: not run yet.
    const scrollTo = async (id) => {
      await tab.mouse.move(800, 400);
      const top = () => frame.evaluate((sel) => document.querySelector(sel).getBoundingClientRect().top, `#step-${id}`);
      for (let k = 0; k < 40; k++) {
        const was = await top();
        if (was < 150 && was > -50) return;
        await tab.mouse.wheel(0, Math.max(-400, Math.min(400, was - 100)));
        await until(top, (t) => t !== was, 'the page to scroll');
      }
    };
    await scrollTo('check');
    await until(marks, (m) => m[3] === 'here', '"you are here" on the question');
    assert.deepEqual(await marks(), ['ok', 'ok', 'todo', 'here', 'todo', 'todo', 'todo'], 'the steps read are done, the run not run, and the rest not seen');
    await inChat(tab, 'dark');
    await snap(tab, 'fix-outline-whole');
    await tab.mouse.wheel(0, 5000);
    await until(marks, (m) => m.at(-1) === 'here', '"you are here" on the recap, at the foot of the page');
    assert.equal((await marks())[4], 'ok', 'the comparison, read on the way');

    // A row brings its card up. The cards the page scrolls past on its way are not read for that.
    await start();
    await frame.locator('#map-list .map-row').nth(5).click();
    await until(marks, (m) => m[5] === 'here', '"you are here" on the practice');
    assert.ok((await frame.evaluate(() => scrollY)) > 0, 'the page scrolled to it');
    assert.deepEqual(await marks(), ['ok', 'todo', 'todo', 'todo', 'todo', 'here', 'todo'], 'none of the cards on the way is marked read');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('on a phone the list of steps opens with the step you are on in view', { timeout: 180000 }, async () => {
  const long = await longLesson();
  const { tab, frame, bridge, seen } = await openHost(CAPS, { ...INLINE, ...CLAUDE.dark.context }, { width: 760 });
  try {
    await skipThrough(bridge, frame, long);
    await goTo(frame, 16);
    assert.match(await at(frame), /-review$/);
    // A phone: the chat as wide as the screen, and the screen 780px tall.
    await tab.setViewportSize({ width: 390, height: 780 });
    await setWidth(tab, frame, 390);
    await frame.locator('#segs').click();
    await until(() => frame.evaluate(() => document.getElementById('step-map').getClientRects().length > 0), Boolean, 'the list');
    // Where the row of the step you are on is on the screen, once the chat has made the frame as tall as the list.
    const onScreen = async () => {
      const f = await tab.locator('#f').boundingBox();
      const r = await frame.evaluate(() => {
        const b = document.querySelector('#map-list [aria-current="step"]').getBoundingClientRect();
        return { top: b.top, bottom: b.bottom };
      });
      return { top: f.y + r.top, bottom: f.y + r.bottom, frame: f.height };
    };
    const here = await until(onScreen, (r) => r.frame >= 1500 && r.top >= 0 && r.bottom <= 780, 'the row of the step you are on to be on the screen');
    assert.ok(here.top >= 0 && here.bottom <= 780, JSON.stringify(here));
    assert.equal(await frame.evaluate(() => document.activeElement.getAttribute('aria-current')), 'step', 'and the keyboard on it');
    await inChat(tab, 'dark');
    await snap(tab, 'fix-outline-phone');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});
