// npm run test:host (with the other page-tests/host*.js files)
//
// The lesson's look inside Claude's chat. The stand-in host here sends Claude's own colour tokens, light and dark, and
// paints the chat behind the frame, so the page is seen as a student sees it: no scrollbar of its own, an opening card
// that fits in one view, and cards with no fill that read as part of the conversation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { useHost, results, openHost as open, until, opened, SHOTS } from './harness.js';

useHost();

async function openHost(...args) {
  const host = await open(...args);
  host.tab.setDefaultTimeout(10000);
  return host;
}

const CAPS = { updateModelContext: { text: {} }, message: { text: {} } };
const FULL = { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'] };

// Claude's colour tokens, light then dark (claude.com/docs/connectors/building/mcp-apps/design-guidelines, "Color
// tokens"). Claude sends each as light-dark(); a host may send the plain value for its mode instead.
const alpha = (hex, a) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')}, ${a})`;
const TOKENS = {
  '--color-background-primary': ['#FFFFFF', '#30302E'],
  '--color-background-secondary': ['#F5F4ED', '#262624'],
  '--color-background-tertiary': ['#FAF9F5', '#141413'],
  '--color-background-inverse': ['#141413', '#FAF9F5'],
  '--color-background-ghost': [alpha('#FFFFFF', 0), alpha('#30302E', 0)],
  '--color-background-info': ['#D6E4F6', '#253E5F'],
  '--color-background-danger': ['#F7ECEC', '#602A28'],
  '--color-background-success': ['#E9F1DC', '#1B4614'],
  '--color-background-warning': ['#F6EEDF', '#483A0F'],
  '--color-background-disabled': [alpha('#FFFFFF', 0.5), alpha('#30302E', 0.5)],
  '--color-text-primary': ['#141413', '#FAF9F5'],
  '--color-text-secondary': ['#3D3D3A', '#C2C0B6'],
  '--color-text-tertiary': ['#73726C', '#9C9A92'],
  '--color-text-inverse': ['#FFFFFF', '#141413'],
  '--color-text-ghost': [alpha('#73726C', 0.5), alpha('#9C9A92', 0.5)],
  '--color-text-info': ['#3266AD', '#80AADD'],
  '--color-text-danger': ['#7F2C28', '#EE8884'],
  '--color-text-success': ['#265B19', '#7AB948'],
  '--color-text-warning': ['#5A4815', '#D1A041'],
  '--color-text-disabled': [alpha('#141413', 0.5), alpha('#FAF9F5', 0.5)],
  '--color-border-primary': [alpha('#1F1E1D', 0.4), alpha('#DEDCD1', 0.4)],
  '--color-border-secondary': [alpha('#1F1E1D', 0.3), alpha('#DEDCD1', 0.3)],
  '--color-border-tertiary': [alpha('#1F1E1D', 0.15), alpha('#DEDCD1', 0.15)],
  '--color-border-inverse': [alpha('#FFFFFF', 0.3), alpha('#141413', 0.15)],
  '--color-border-ghost': [alpha('#1F1E1D', 0), alpha('#DEDCD1', 0)],
  '--color-border-info': ['#4682D5', '#4682D5'],
  '--color-border-danger': ['#A73D39', '#CD5C58'],
  '--color-border-success': ['#437426', '#599130'],
  '--color-border-warning': ['#805C1F', '#A87829'],
  '--color-border-disabled': [alpha('#1F1E1D', 0.1), alpha('#DEDCD1', 0.1)],
  '--color-ring-primary': [alpha('#141413', 0.7), alpha('#FAF9F5', 0.7)],
  '--color-ring-secondary': [alpha('#3D3D3A', 0.7), alpha('#C2C0B6', 0.7)],
  '--color-ring-inverse': [alpha('#FFFFFF', 0.7), alpha('#141413', 0.7)],
  '--color-ring-info': [alpha('#3266AD', 0.5), alpha('#80AADD', 0.5)],
  '--color-ring-danger': [alpha('#A73D39', 0.5), alpha('#CD5C58', 0.5)],
  '--color-ring-success': [alpha('#437426', 0.5), alpha('#599130', 0.5)],
  '--color-ring-warning': [alpha('#805C1F', 0.5), alpha('#A87829', 0.5)],
};
// The host context Claude gives a view in this mode. Anthropic Sans is Claude's font; Inter stands in where it is
// installed, so lines break about where they do in Claude.
const claude = (theme, { plain = false } = {}) => ({
  theme,
  styles: {
    variables: {
      ...Object.fromEntries(Object.entries(TOKENS).map(([name, [light, dark]]) => [name, plain ? (theme === 'dark' ? dark : light) : `light-dark(${light}, ${dark})`])),
      '--font-sans': '"Anthropic Sans", Inter, sans-serif',
    },
  },
});
// The chat behind the frame: the dark one as measured in the owner's screenshot of Claude, the light one Claude's
// tertiary background.
const CHAT = { dark: '#181818', light: '#FAF9F5' };
const paintChat = (tab, theme) =>
  tab.evaluate(([scheme, colour]) => {
    document.documentElement.style.colorScheme = scheme;
    document.body.style.background = colour;
  }, [theme, CHAT[theme]]);

// A stand-in for a Commons photo: a drawing of a photo's size, so the page lays it out as it would the real one.
const picture = (w, h) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs><linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7FA9C9"/><stop offset="1" stop-color="#3F6F93"/></linearGradient></defs>
<rect width="${w}" height="${h}" fill="url(#water)"/>
${Array.from({ length: 9 }, (_, k) => `<path d="M0 ${(h * (k + 0.5)) / 9} q ${w / 8} ${-h / 40} ${w / 4} 0 t ${w / 4} 0 t ${w / 4} 0 t ${w / 4} 0" fill="none" stroke="#DCEBF5" stroke-opacity=".35" stroke-width="${h / 90}"/>`).join('')}
<g transform="translate(${w * 0.62} ${h * 0.42}) scale(${Math.min(w, h) / 540})"><ellipse rx="150" ry="70" fill="#8A6A45"/><circle cx="130" cy="-80" r="46" fill="#6E5536"/><path d="M168 -86 l70 12 -70 16z" fill="#D9A441"/><path d="M-60 -10 q60 -50 150 -10" fill="none" stroke="#3D6FB3" stroke-width="16"/></g>
${[[0.2, 0.62], [0.36, 0.72], [0.5, 0.82]].map(([x, y]) => `<g transform="translate(${w * x} ${h * y}) scale(${Math.min(w, h) / 1300})"><ellipse rx="150" ry="80" fill="#C9A64B"/><circle cx="120" cy="-80" r="56" fill="#B38F3A"/><path d="M168 -86 l60 12 -60 16z" fill="#7A5A22"/></g>`).join('')}
</svg>`);
const PHOTOS = { landscape: [960, 533], portrait: [600, 800] };
const mediaFor = (shape) => {
  const [width, height] = PHOTOS[shape];
  return { lesson: { file: 'Mallard with ducklings.jpg', src: `https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/Mallard_with_ducklings.jpg/${width}px-Mallard_with_ducklings.jpg`, page: 'https://commons.wikimedia.org/wiki/File:Mallard_with_ducklings.jpg', width, height, author: 'Mat Fascione', license: 'CC BY-SA 2.0', alt: 'A mallard on the water with her ducklings', caption: 'A brood following its mother' } };
};
// The lesson in the owner's screenshot, as its opening card shows it: this topic and goal over an example's steps.
const DUCKS = { topic: 'Ducklings: from egg to flight, and imprinting', goal: 'Explain why a newly hatched duckling follows its mother, and predict who it will follow when things go differently.', level: 'beginner' };
// Shows the example in the frame, with a photo of this shape on its opening card (none: no photo).
async function teach({ tab, frame, bridge }, { example = 'quicksort', photo = 'landscape', lesson: changes = DUCKS } = {}) {
  const { args, result } = results[example];
  const lesson = { ...result.structuredContent.lesson, ...changes };
  if (photo) await tab.route(/upload\.wikimedia\.org/, (route) => route.fulfill({ contentType: 'image/svg+xml', body: picture(...PHOTOS[photo]) }));
  await bridge.sendToolInput({ arguments: { ...args, lesson } });
  await bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, lesson, ...(photo ? { media: mediaFor(photo) } : {}) } });
  await opened(frame);
  if (photo) await until(() => frame.evaluate(() => { const img = document.querySelector('#cell-goal .photo img'); return img.complete && img.naturalWidth > 0; }), Boolean, 'the photo to load');
  return lesson;
}

// The page as shown: the bottom of its last visible part, plus the column's padding below it.
const content = (frame) =>
  frame.evaluate(() => {
    const nb = document.getElementById('nb');
    const bottom = Math.max(...[...nb.children].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect().bottom));
    return Math.ceil(bottom + scrollY + parseFloat(getComputedStyle(nb).paddingBottom));
  });
const frameHeight = async (tab) => (await tab.locator('#f').boundingBox()).height;
// Waits until the page has asked the host for the height it shows, and the chat has made the frame that tall (or as
// tall as its cap allows).
const fitted = async (tab, frame, seen, cap = Infinity) => {
  const sized = await until(async () => ({ asked: seen.sizes.at(-1), shows: await content(frame) }), ({ asked, shows }) => Math.abs(asked - shows) <= 1, 'the page to ask for its height');
  await until(() => frameHeight(tab), (h) => Math.abs(h - Math.min(sized.asked, cap)) <= 1, 'the frame to take the height asked for');
  return sized;
};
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
// The parts of the opening card, each as its box in the window (null for one that does not show).
const opening = async (frame) => {
  const card = frame.locator('#cell-goal');
  const parts = { card, goal: card.locator('.goal-text'), photo: card.locator('.photo img'), caption: card.locator('.photo figcaption'), stepsLine: card.locator('.plan-h'), seeSteps: card.locator('.plan-more > summary'), testMe: card.getByRole('button', { name: 'I can already: test me' }), showMe: card.locator('[data-primary]') };
  const boxes = {};
  for (const [name, part] of Object.entries(parts)) boxes[name] = (await part.count()) && (await part.isVisible()) ? await part.boundingBox() : null;
  return boxes;
};
const right = (b) => b.x + b.width;
const bottom = (b) => b.y + b.height;
const IN_VIEW = ['goal', 'stepsLine', 'seeSteps', 'testMe', 'showMe'];
const assertInView = (boxes, { height }, what) => {
  for (const name of IN_VIEW) assert.ok(boxes[name] && boxes[name].y >= 0 && bottom(boxes[name]) <= height, `${what}: ${name} is in view: ${JSON.stringify(boxes[name])}`);
};
const assertBeside = (boxes, what) => {
  assert.ok(boxes.photo.x >= right(boxes.goal) && boxes.photo.y < bottom(boxes.goal) && bottom(boxes.photo) > boxes.goal.y, `${what}: the photo is beside the goal: ${JSON.stringify({ goal: boxes.goal, photo: boxes.photo })}`);
};

test("the opening card fits in one view at the owner's size, with the photo beside the goal, in Claude's dark and light looks", { timeout: 60000 }, async () => {
  for (const theme of ['dark', 'light']) {
    const host = await openHost(CAPS, { ...FULL, ...claude(theme) }, { width: OWNER.width });
    const { tab, frame, seen } = host;
    try {
      await tab.setViewportSize(OWNER);
      await paintChat(tab, theme);
      await teach(host);
      const { asked } = await fitted(tab, frame, seen);
      const boxes = await opening(frame);
      assertBeside(boxes, theme);
      assertInView(boxes, OWNER, theme);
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

test('the goal photo is beside the goal at 720px, under it and held to 240px at 390px, and large in full screen', { timeout: 60000 }, async () => {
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
      assert.ok(wide.photo.height <= 240.5 && right(wide.photo) <= right(wide.card), `${shape}, 720px: ${JSON.stringify(wide.photo)}`);

      await width(tab, frame, 390);
      await fitted(tab, frame, seen);
      const phone = await opening(frame);
      assert.ok(phone.photo.y >= bottom(phone.goal) && phone.stepsLine.y >= bottom(phone.caption), `${shape}, 390px: the photo is under the goal, over the steps line: ${JSON.stringify(phone)}`);
      assertWhole(phone.photo, shape, `${shape}, 390px`);
      assert.ok(phone.photo.x === phone.goal.x && right(phone.photo) <= right(phone.goal) + 0.5, `${shape}, 390px: the photo is no wider than the card's text: ${JSON.stringify(phone)}`);
      // A wide photo takes the card's width, well under the cap; a tall one is held to it.
      if (shape === 'landscape') assert.ok(Math.abs(phone.photo.width - phone.goal.width) <= 0.5 && phone.photo.height < 200, JSON.stringify(phone.photo));
      else assert.ok(Math.abs(phone.photo.height - 240) <= 0.5, `a tall photo is 240px tall: ${JSON.stringify(phone.photo)}`);

      // Full screen keeps the large photo, as wide as the card and up to 360px tall, under the goal.
      await width(tab, frame, 720);
      await frame.locator('#full-top').click();
      await until(() => frame.evaluate(() => document.documentElement.dataset.display), (d) => d === 'fullscreen', 'full screen');
      const full = await opening(frame);
      assert.ok(full.photo.y >= bottom(full.goal) && Math.abs(full.photo.width - full.goal.width) <= 0.5, `${shape}, full screen: the photo is under the goal and as wide: ${JSON.stringify(full)}`);
      assert.ok(shape === 'landscape' ? full.photo.height > 340 : Math.abs(full.photo.height - 360) <= 0.5, `${shape}, full screen: the large photo: ${JSON.stringify(full.photo)}`);
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test("a tall photo, no photo and a photo that does not load each leave the opening card in one view at the owner's size", { timeout: 60000 }, async () => {
  // A tall photo: beside the goal, in its own shape, with the buttons in view.
  const tall = await openHost(CAPS, { ...FULL, ...claude('dark') }, { width: OWNER.width });
  try {
    await tall.tab.setViewportSize(OWNER);
    await paintChat(tall.tab, 'dark');
    await teach(tall, { photo: 'portrait' });
    const { asked } = await fitted(tall.tab, tall.frame, tall.seen);
    const boxes = await opening(tall.frame);
    assertBeside(boxes, 'a tall photo');
    assertWhole(boxes.photo, 'portrait', 'a tall photo');
    assertInView(boxes, OWNER, 'a tall photo');
    assert.ok(asked <= OWNER.height, `a tall photo: the page asks for ${asked}px`);
    assert.ok(Math.abs(right(boxes.photo) - right(boxes.showMe)) <= 0.5, `a tall photo ends where the main button does: ${JSON.stringify(boxes)}`);
    assert.deepEqual(tall.seen.errors, []);
  } finally {
    await tall.tab.close();
  }

  // No photo: the goal has the card's width.
  const none = await openHost(CAPS, { ...FULL, ...claude('dark') }, { width: OWNER.width });
  let plain;
  try {
    await none.tab.setViewportSize(OWNER);
    await paintChat(none.tab, 'dark');
    await teach(none, { photo: null });
    plain = await fitted(none.tab, none.frame, none.seen);
    const boxes = await opening(none.frame);
    assert.equal(boxes.photo, null);
    assert.ok(boxes.goal.width > boxes.card.width * 0.9, `no photo: the goal has the card's width: ${JSON.stringify(boxes)}`);
    assertInView(boxes, OWNER, 'no photo');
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
    const boxes = await opening(frame);
    assert.ok(boxes.goal.width > boxes.card.width * 0.9, `the goal has the card's width again: ${JSON.stringify(boxes)}`);
    assert.ok(after.asked < before.asked && after.asked === plain.asked, `the card is as tall as one with no photo: ${before.asked}px, then ${after.asked}px (no photo: ${plain.asked}px)`);
    assert.deepEqual(seen.errors, ['Failed to load resource: net::ERR_FAILED'], 'only the browser\'s note that the photo failed');
  } finally {
    await gone.tab.close();
  }
});

test('beside the photo, See the steps opens the list under the photo, across the card, and stays where it was', { timeout: 60000 }, async () => {
  const host = await openHost(CAPS, { ...FULL, ...claude('dark') }, { width: OWNER.width });
  const { tab, frame, seen } = host;
  try {
    await paintChat(tab, 'dark');
    const lesson = await teach(host);
    await fitted(tab, frame, seen);
    const shut = await opening(frame);
    assert.ok(shut.seeSteps.y < bottom(shut.caption) && right(shut.seeSteps) <= shut.photo.x, `See the steps is beside the photo: ${JSON.stringify(shut)}`);
    await frame.locator('#cell-goal .plan-more > summary').click();
    await fitted(tab, frame, seen);
    const open = await opening(frame);
    assert.deepEqual(open.seeSteps, shut.seeSteps, 'See the steps stays where it was');
    const rows = await frame.locator('#cell-goal .plan .map-row').evaluateAll((all) => all.map((r) => r.getBoundingClientRect().toJSON()));
    assert.equal(rows.length, lesson.blocks.length);
    assert.ok(rows[0].top >= bottom(open.caption), `the list starts under the photo's caption: ${rows[0].top}px, ${bottom(open.caption)}px`);
    assert.ok(rows.every((r) => r.left <= open.goal.x && r.right >= right(open.photo)), `each row runs across the card: ${JSON.stringify(rows[0])}`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test("safety notes go across the card under a wide photo and beside a tall one, and the card fits in one view at the owner's size with the longest goal", { timeout: 60000 }, async () => {
  // The balisong lesson has three safety notes; the goal here is as long as a goal may be.
  const goal = 'Explain why a newly hatched duckling follows its mother wherever she goes, and predict who or what it will follow when its first hours go differently to usual.';
  for (const shape of ['landscape', 'portrait']) {
    const host = await openHost(CAPS, { ...FULL, ...claude('dark') }, { width: OWNER.width });
    const { tab, frame, seen } = host;
    try {
      await tab.setViewportSize(OWNER);
      await paintChat(tab, 'dark');
      await teach(host, { example: 'balisong-y2k', photo: shape, lesson: { goal } });
      const { asked } = await fitted(tab, frame, seen);
      const boxes = await opening(frame);
      const notes = await frame.locator('#safety').boundingBox();
      assert.equal(await frame.locator('#cell-goal .goal-text').textContent(), goal);
      assertBeside(boxes, shape);
      assert.ok(notes.x === boxes.goal.x && notes.y >= bottom(boxes.stepsLine) + 8, `${shape}: the notes are under the steps line: ${JSON.stringify({ notes, boxes })}`);
      if (shape === 'landscape') assert.ok(notes.y >= bottom(boxes.caption) + 8 && right(notes) > boxes.photo.x, `the notes run across the card, clear of the photo: ${JSON.stringify({ notes, boxes })}`);
      else assert.ok(notes.y < bottom(boxes.photo) && right(notes) <= boxes.photo.x - 8, `the notes are beside the tall photo: ${JSON.stringify({ notes, boxes })}`);
      assert.ok(boxes.seeSteps.y >= bottom(notes), `${shape}: See the steps is under the notes`);
      assertInView(boxes, OWNER, shape);
      assert.ok(asked <= OWNER.height, `${shape}: the page asks for ${asked}px`);
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});
