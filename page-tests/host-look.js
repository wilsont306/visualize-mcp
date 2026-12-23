// npm run test:host (with the other page-tests/host*.js files)
//
// The lesson's look inside Claude's chat. The stand-in host here sends Claude's own colour tokens, light and dark, and
// paints the chat behind the frame, so the page is seen as a student sees it: no scrollbar of its own, an opening card
// that fits in one view, and cards with no fill that read as part of the conversation.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { useHost, results, client, browser, load, openHost as open, until, now, press, at, opened, SHOTS } from './harness.js';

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
// tertiary background. The page is not told the chat's colour, so what it puts straight on the chat has to read on any
// of Claude's backgrounds for that mode (CHATS).
const CHAT = { dark: '#181818', light: '#FAF9F5' };
const CHATS = { dark: ['#141413', CHAT.dark, '#262624', '#30302E'], light: ['#FFFFFF', CHAT.light, '#F5F4ED'] };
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

test('the goal photo is beside the goal at 720px and at 600px, under it and held to 240px at 390px, and large in full screen', { timeout: 60000 }, async () => {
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

      // Beside it while the card has the room: in a frame 600px wide, not in one a little narrower.
      await width(tab, frame, 600);
      assertBeside(await opening(frame), `${shape}, 600px`);
      await width(tab, frame, 580);
      const narrow = await opening(frame);
      assert.ok(narrow.photo.y >= bottom(narrow.goal), `${shape}, 580px: the photo is under the goal: ${JSON.stringify(narrow)}`);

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
      // And the chosen style, with its filled card: the chat's look is for the chat.
      const look = await frame.evaluate(() => ({ style: document.documentElement.dataset.style, card: getComputedStyle(document.getElementById('cell-goal')).backgroundColor }));
      assert.ok(look.style === 'playful' && look.card !== 'rgba(0, 0, 0, 0)', `${shape}, full screen: ${JSON.stringify(look)}`);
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

// How every piece of text in these parts of the page stands out from what is behind it, as WCAG counts contrast. What
// is behind it: the chat's colour, then each background from the page down to the text, with every opacity on the way.
// chats: the colours the chat may have behind a page that paints none; the lowest contrast over them is the one given.
// Left out: text that is not shown, controls that are switched off, and what the page has made wait (inert: the card
// under a list of steps opened over it, dimmed until the list closes). Returns the texts under 4.5:1 (3:1 for large
// text: 24px, or 18.66px bold), and how many texts it measured.
const lowContrast = (frame, parts, chats) =>
  frame.evaluate(
    ([parts, chats]) => {
      const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const read = (css) => {
        for (const mark of ['#010203', '#040506']) {
          pen.fillStyle = mark;
          pen.fillStyle = css;
          if (pen.fillStyle !== mark) break;
          if (mark === '#040506') throw new Error(`a colour this test cannot read: ${css}`);
        }
        pen.clearRect(0, 0, 1, 1);
        pen.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
        return [r / 255, g / 255, b / 255, a / 255];
      };
      // One colour laid over another, each with its own alpha.
      const over = ([r, g, b, a], [R, G, B, A]) => {
        const out = a + A * (1 - a);
        return out === 0 ? [0, 0, 0, 0] : [...[[r, R], [g, G], [b, B]].map(([top, under]) => (top * a + under * A * (1 - a)) / out), out];
      };
      const faded = ([r, g, b, a], by) => [r, g, b, a * by];
      const lum = (c) => c.slice(0, 3).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
      const ratio = (x, y) => {
        const [hi, lo] = [lum(x), lum(y)].sort((p, q) => q - p);
        return (hi + 0.05) / (lo + 0.05);
      };
      // The text's colour and its background as drawn: each element is painted over its parent's background, and an
      // element with an opacity fades with all it holds.
      const drawn = (e, ink) => {
        let bg = read(getComputedStyle(e).backgroundColor);
        let text = over(ink, bg);
        for (let n = e; n.parentElement; n = n.parentElement) {
          const fade = Number(getComputedStyle(n).opacity);
          const behind = read(getComputedStyle(n.parentElement).backgroundColor);
          bg = over(faded(bg, fade), behind);
          text = over(faded(text, fade), behind);
        }
        const fade = Number(getComputedStyle(document.documentElement).opacity);
        return chats.map((chat) => [over(faded(text, fade), read(chat)), over(faded(bg, fade), read(chat))]);
      };
      const shown = (e) => e.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true }) && [...e.getClientRects()].some((r) => r.width > 1 && r.height > 1);
      const off = (e) => e.closest(':disabled, [aria-disabled="true"], [inert]') !== null;
      const name = (e) => {
        const path = [];
        for (let n = e; n && n.id !== 'nb' && path.length < 4; n = n.parentElement) path.unshift(n.id ? `#${n.id}` : `${n.localName}${[...n.classList].map((c) => `.${c}`).join('')}`);
        return path.join(' > ');
      };
      const low = [];
      let texts = 0;
      const measure = (e, words, style, ink) => {
        const size = parseFloat(style.fontSize);
        const least = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700) ? 3 : 4.5;
        const worst = Math.min(...drawn(e, read(ink)).map(([text, bg]) => ratio(text, bg)));
        texts += 1;
        if (worst < least) low.push(`${name(e)} "${words.trim().replace(/\s+/g, ' ').slice(0, 40)}" ${worst.toFixed(2)}:1`);
      };
      for (const part of document.querySelectorAll(parts)) {
        if (!shown(part)) continue;
        for (const e of [part, ...part.querySelectorAll('*')]) {
          if (!shown(e) || off(e) || e.closest('option')) continue;
          const style = getComputedStyle(e);
          const svg = e instanceof SVGElement;
          // What it shows as text: its own words, what a field holds or asks for, and words its ::before or ::after adds.
          const own = [...e.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.data).join('');
          if (own.trim()) measure(e, own, style, svg ? style.fill : style.color);
          if (e.matches('input:not([type="radio"], [type="checkbox"], [type="range"]), textarea, select')) {
            const held = e.matches('select') ? e.selectedOptions[0]?.textContent ?? '' : e.value;
            if (held.trim()) measure(e, held, style, style.color);
            else if (e.placeholder) measure(e, e.placeholder, style, getComputedStyle(e, '::placeholder').color);
          }
          for (const pseudo of ['::before', '::after']) {
            const made = getComputedStyle(e, pseudo);
            if (/[^\s"']/.test(made.content.replace(/^(none|normal)$/, '').replace(/counter\([^)]*\)/g, '1'))) measure(e, `${pseudo} ${made.content}`, made, made.color);
          }
        }
      }
      return { low, texts };
    },
    [parts, chats],
  );

// The Python lesson: its code, table, cycle and flashcards.
before(async () => {
  const ex = await load('python-basics');
  const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
  const args = { research: saved.structuredContent.research, lesson: ex.lesson };
  results['python-basics'] = { args, result: await client.callTool({ name: 'teach', arguments: args }) };
  assert.notEqual(results['python-basics'].result.isError, true, results['python-basics'].result.content?.[0]?.text);
});

// On to a step by the keys, once a press in the lesson has given it the keyboard: Alt+→ goes to the step after this
// one, whatever it asks (from outside a field, where the keys move the caret).
async function goTo(frame, id) {
  for (let k = 0; k < 30 && (await at(frame)) !== `step-${id}`; k++) {
    await frame.evaluate(() => document.activeElement?.blur());
    await frame.locator('body').press('Alt+ArrowRight');
  }
  assert.equal(await at(frame), `step-${id}`);
}
const blockOf = (example, type) => results[example].result.structuredContent.lesson.blocks.find((b) => b.type === type);

// Every kind of step, as a student reaches it in each example. look(name) is called at each: on the opening card, a note
// with the Next line under it, a run under way, the options with How sure, each band, a table, practice, the recap,
// the Steps list, a review card, a diagram, code with a line's note, the same code in another language, a cycle,
// flashcards front and back, the how-to steps beside their 3D model with a mistake, a why and Try it, the footage
// step, the 3D model's own card, a lucky guess with its reason, a put-in-order and a label question.
const WALKS = {
  quicksort: async ({ frame, card, look }) => {
    await look('the opening card');
    await press(frame);
    await look('a note, with the Next line');
    await goTo(frame, 'run');
    for (let k = 0; k < 6; k++) await card.getByRole('button', { name: 'Next move' }).click();
    await look('the algorithm run');
    await goTo(frame, 'check');
    const q = blockOf('quicksort', 'quiz').questions[0];
    const wrong = q.answer === 0 ? 1 : 0;
    await card.locator('.opt').nth(wrong).click();
    await look('answer options and How sure');
    await card.getByRole('button', { name: 'Sure', exact: true }).click();
    await look('a wrong answer');
    await card.getByRole('button', { name: 'Need a hint?' }).click();
    await look('a hint');
    await press(frame); // Try again
    await card.locator('.opt').nth(q.answer).click();
    await press(frame); // Check
    await look('a right answer');
    await goTo(frame, 'vs');
    await look('a comparison table');
    await goTo(frame, 'practice');
    await card.locator('.answer').fill('1');
    await press(frame);
    await look('practice, after a miss');
    await goTo(frame, 'recap');
    await look('the recap');
    await frame.locator('[aria-controls="step-map"]:visible').click();
    // The list opens over the card, which waits, dimmed, until it closes: what the student reads is the list.
    const list = await frame.evaluate(() => ({ outline: document.getElementById('nb').dataset.outline, cardWaits: document.getElementById('cards').inert, rows: document.querySelectorAll('#map-list .map-row').length }));
    assert.deepEqual([list.outline, list.cardWaits], ['over', true], 'the card waits under the list');
    assert.ok((await lowContrast(frame, '#step-map', ['#808080'])).texts >= list.rows, "the list's own texts are measured");
    await look('the Steps list');
    await frame.locator('[aria-controls="step-map"]:visible').click();
    await press(frame); // Review the 2 I missed
    await look('a review card');
  },
  'python-basics': async ({ frame, card, look }) => {
    await press(frame);
    await goTo(frame, 'indexes');
    await look('a diagram');
    await goTo(frame, 'predict-list');
    await card.locator('.code-gutter .ln.noted').first().click();
    await look('code, with a line opened');
    await card.getByRole('tab', { name: 'Java', exact: true }).click();
    await look('code in another language');
    await goTo(frame, 'loop');
    await card.locator('.stage-card').first().click();
    await look('a cycle');
    await goTo(frame, 'cards');
    await look('a flashcard');
    await press(frame); // Show the back
    await look('a flashcard, turned');
  },
  'balisong-y2k': async ({ frame, card, look }) => {
    await press(frame);
    await goTo(frame, 'how');
    await look('how-to steps with the 3D model');
    // A tap on a step goes straight to it: the one with a common mistake, the one with a why, then the last, for Try it.
    const items = blockOf('balisong-y2k', 'steps').items;
    const tap = (k) => card.locator('.step-list > li > button').nth(k).click();
    for (const [aside, has, starts] of [['a common mistake', 'mistake', /^Common mistake: /], ['a why', 'why', /^Why: /]]) {
      await tap(items.findIndex((item) => item[has]));
      assert.match(await card.locator('.step-extra:visible').textContent(), starts);
      await look(`how-to steps, ${aside}`);
    }
    await tap(items.length - 1);
    await press(frame); // Try it
    await look('how-to steps, Try it');
    await goTo(frame, 'you-vs-pro');
    await look('footage');
    await frame.locator('body').press('Alt+ArrowLeft');
    await frame.locator('body').press('Alt+ArrowLeft');
    assert.equal(await at(frame), 'step-move');
    await look('the 3D model');
    await goTo(frame, 'check');
    await card.locator('.opt').nth(blockOf('balisong-y2k', 'quiz').questions[0].answer).click();
    await card.getByRole('button', { name: 'Not sure', exact: true }).click();
    await look('a lucky guess, to explain');
    await card.locator('.explain').fill('The fingertips sit where the handles close.');
    await press(frame); // Explain
    await look('a reason given');
    await press(frame); // Next question
    await look('a put-in-order question');
    await press(frame); // Think so: the order it came in is not the right one
    await look('a put-in-order question, checked');
    await card.getByRole('button', { name: 'Show answer' }).click();
    await press(frame); // Next question
    await look('a label question');
    for (const pick of await card.locator('.label-picks select').all()) await pick.selectOption({ index: 1 });
    await press(frame); // Think so
    await look('a label question, checked');
  },
};
// Walks the examples in a chat of this theme, 717px wide, whose host gives this context. mode: the student's own choice
// of Light or Dark, made in the settings before the walk. see(name, host) is called at each scene.
async function everyStep({ theme, context = claude(theme), mode = null, examples = Object.keys(WALKS) }, see) {
  for (const example of examples) {
    const host = await openHost(CAPS, { ...FULL, ...context }, { width: OWNER.width });
    const { tab, frame, seen } = host;
    try {
      await paintChat(tab, theme);
      // Python is left loading: the code is looked at, not run.
      await tab.route(/cdn\.jsdelivr\.net/, () => {});
      await teach(host, { example, photo: example === 'quicksort' ? 'landscape' : null, lesson: {} });
      if (mode) {
        await press(frame);
        await frame.locator('#settings-btn').click();
        await frame.locator('#settings label.seg', { hasText: mode }).click();
        await frame.locator('#settings-btn').click();
        // Back to the goal from the card: Alt+arrows are the page's keys, not the Settings button's.
        await now(frame).locator('h2').press('Alt+ArrowLeft');
        assert.equal(await at(frame), 'step-goal');
      }
      await WALKS[example]({ ...host, card: now(frame), look: async (name) => see(name, { ...host, sized: await fitted(tab, frame, seen) }) });
      assert.deepEqual(seen.errors, [], `${example}, ${theme}`);
    } finally {
      await tab.close();
    }
  }
}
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
// What a scene looks at: the open card and what the page puts around it on its own background.
const PARTS = '#title-block, #room, .step[data-state="now"] .cell, #step-map, #next';
// The frame as the student sees it, from its top to the end of the page, with the pointer off the card.
const snap = async (tab, frame) => {
  await tab.evaluate(() => scrollTo(0, 0));
  await frame.evaluate(() => scrollTo(0, 0));
  await tab.mouse.move(0, 0);
  return tab.screenshot({ fullPage: true, clip: await tab.locator('#f').boundingBox() });
};
// The scenes on the sheet that SHOTS saves, in three columns, each under its name.
const SHEET = ['answer options and How sure', 'a wrong answer', 'a hint', 'a right answer', 'a comparison table', 'a flashcard, turned', 'the recap', 'the Steps list', 'a note, with the Next line', 'code, with a line opened', 'how-to steps with the 3D model', 'the algorithm run'];
async function saveSheet(name, shots) {
  const page = await browser.newPage({ viewport: { width: 3 * OWNER.width + 4 * 24, height: 600 } });
  try {
    const cells = shots.map((shot) => `<figure><figcaption>${shot.name}</figcaption><img src="data:image/png;base64,${shot.png.toString('base64')}"></figure>`);
    await page.setContent(`<!doctype html><style>
body { margin: 0; padding: 24px; background: #6B6B6B; columns: 3; column-gap: 24px; }
figure { margin: 0; padding-bottom: 24px; break-inside: avoid; } figcaption { font: 600 15px/28px sans-serif; color: #FFFFFF; } img { display: block; width: 100%; }
</style>${cells.join('')}`);
    await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
  } finally {
    await page.close();
  }
}

for (const theme of ['dark', 'light']) {
  test(`every kind of step reads clearly on a card with no fill, in Claude's ${theme} look`, { timeout: 120000 }, async (t) => {
    const low = [];
    const counts = [];
    const shots = [];
    await everyStep({ theme }, async (name, { tab, frame }) => {
      const found = await lowContrast(frame, PARTS, CHATS[theme]);
      counts.push(`${name} ${found.texts}`);
      low.push(...found.low.map((text) => `${name}: ${text}`));
      if (SHOTS && SHEET.includes(name)) shots.push({ name, png: await snap(tab, frame) });
    });
    t.diagnostic(`texts measured: ${counts.join('; ')}`);
    for (const line of low) t.diagnostic(line);
    assert.deepEqual(low, []);
    assert.ok(counts.length >= 30, 'every scene was looked at');
    if (SHOTS) await saveSheet(theme === 'dark' ? 'look-steps' : 'look-steps-light', SHEET.map((name) => shots.find((shot) => shot.name === name)));
  });
}

test("on a card with no fill, the Next line has none either, a table is filled whole, and a line's card has an outline", { timeout: 60000 }, async () => {
  const SURFACE = 'rgb(48, 48, 46)'; // Claude's dark primary background, which fills what stands out from the chat
  const css = (frame, selector, ...props) =>
    frame.evaluate(([sel, names]) => names.map((name) => getComputedStyle(document.querySelector(sel))[name]), [`.step[data-state="now"] ${selector}`, props]);
  const sort = await openHost(CAPS, { ...FULL, ...claude('dark') }, { width: OWNER.width });
  try {
    await paintChat(sort.tab, 'dark');
    await teach(sort, { lesson: {} });
    await press(sort.frame);
    assert.deepEqual(await sort.frame.evaluate(() => [getComputedStyle(document.getElementById('next-text')).backgroundColor, document.getElementById('next').offsetParent !== null]), ['rgba(0, 0, 0, 0)', true], 'the Next line');
    await goTo(sort.frame, 'vs');
    assert.deepEqual(await css(sort.frame, '.table-scroll', 'backgroundColor'), [SURFACE], 'the table');
    assert.deepEqual(await css(sort.frame, '.compare tbody th', 'backgroundColor', 'position'), [SURFACE, 'sticky'], "the table's first column, which stays put");
    assert.deepEqual(sort.seen.errors, []);
  } finally {
    await sort.tab.close();
  }
  const python = await openHost(CAPS, { ...FULL, ...claude('dark') }, { width: OWNER.width });
  try {
    await paintChat(python.tab, 'dark');
    await python.tab.route(/cdn\.jsdelivr\.net/, () => {});
    await teach(python, { example: 'python-basics', photo: null, lesson: {} });
    await press(python.frame);
    await goTo(python.frame, 'predict-list');
    await now(python.frame).locator('.code-gutter .ln.noted').first().click();
    assert.deepEqual(await css(python.frame, '.line-card', 'borderTopWidth', 'borderTopStyle'), ['1px', 'solid'], "a line's card");
    assert.deepEqual(python.seen.errors, []);
  } finally {
    await python.tab.close();
  }
});

test("on a phone in the chat, on a card with no fill, the steps' 3D model is a panel of its own, between the steps' words", { timeout: 60000 }, async () => {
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
        const s = getComputedStyle(rig);
        return { stays: s.position, edges: [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth], corner: s.borderTopLeftRadius, card: getComputedStyle(rig.closest('.cell')).backgroundColor, inList: Boolean(rig.closest('.step-list')) };
      });
      assert.deepEqual(panel, { stays: 'static', edges: ['1px', '1px', '1px', '1px'], corner: '12px', card: 'rgba(0, 0, 0, 0)', inList: true }, cap ? `under a ${cap}px cap` : 'with no cap');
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
        assert.deepEqual(await frame.evaluate(() => ({ style: document.documentElement.dataset.style, colours: document.documentElement.dataset.hostColors })), { style: 'native', colours: 'on' }, what);
        const look = await frame.evaluate(() => {
          const css = (selector) => getComputedStyle(document.querySelector(selector));
          const [button, card, ask] = ['#cell-goal .btn-go', '#cell-goal', '#cell-goal .ask'].map(css);
          return { button: button.backgroundColor, label: button.color, card: card.backgroundColor, border: card.borderTopColor, ask: ask.color, askFill: ask.backgroundColor, page: getComputedStyle(document.body).backgroundColor };
        });
        assert.deepEqual(look, { ...LOOK_F[theme], card: 'rgba(0, 0, 0, 0)', askFill: 'rgba(0, 0, 0, 0)', page: 'rgba(0, 0, 0, 0)' }, what);
        for (const part of ['#cell-goal .btn-go', '#cell-goal .ask', '#cell-goal']) {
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

test('a host that sends no style variables gets cards with their fill, the green button, and steps that read clearly', { timeout: 120000 }, async (t) => {
  for (const theme of ['dark', 'light']) {
    let card = null;
    const { low, counts } = await unclear({ theme, context: { theme }, examples: ['quicksort'] }, CHATS[theme]);
    const host = await openHost(CAPS, { ...FULL, theme }, { width: OWNER.width });
    try {
      await teach(host);
      card = await host.frame.evaluate(() => {
        const css = (selector) => getComputedStyle(document.querySelector(selector));
        return { colours: document.documentElement.dataset.hostColors, card: css('#cell-goal').backgroundColor, button: css('#cell-goal .btn-go').backgroundColor };
      });
    } finally {
      await host.tab.close();
    }
    assert.equal(card.colours, 'off', theme);
    assert.notEqual(card.card, 'rgba(0, 0, 0, 0)', `${theme}: the card keeps its fill`);
    assert.equal(card.button, LOOK_F[theme].button, theme);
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
      await everyStep({ theme, context: claude(theme, { plain }), mode, examples: ['quicksort'] }, async (name, { frame }) => {
        painted.push(await frame.evaluate(() => ({ theme: document.documentElement.dataset.theme, colours: document.documentElement.dataset.hostColors, page: getComputedStyle(document.body).backgroundColor })));
        low.push(...(await lowContrast(frame, `${PARTS}, #bar`, CHATS[theme])).low.map((text) => `${name}: ${text}`));
      });
      assert.ok(painted.length >= 12 && painted.every((p) => p.theme === mode.toLowerCase() && p.colours === 'off' && p.page !== 'rgba(0, 0, 0, 0)'), `${what}: ${JSON.stringify(painted[0])}`);
      for (const line of low) t.diagnostic(`${what}: ${line}`);
      assert.deepEqual(low, [], what);
    }
  }
});

test('a quiet button that starts the actions row lines up with the card\'s text', { timeout: 60000 }, async () => {
  const host = await openHost(CAPS, { ...FULL, ...claude('dark') }, { width: OWNER.width });
  const { tab, frame, seen } = host;
  try {
    await paintChat(tab, 'dark');
    await teach(host, { lesson: {} });
    // Where the words of each start, to the left.
    const starts = (...selectors) =>
      frame.evaluate((all) => all.map((selector) => {
        const words = document.createRange();
        words.selectNodeContents(document.querySelector(`.step[data-state="now"] ${selector}`));
        return words.getBoundingClientRect().left;
      }), selectors);
    const lined = async (button, text, what) => {
      const [b, t] = await starts(button, text);
      assert.ok(Math.abs(b - t) <= 0.5, `${what}: the button's words start at ${b}px, the card's text at ${t}px`);
    };
    assert.equal(await now(frame).locator('.acts .sec .btn.quiet').textContent(), 'I can already: test me');
    await lined('.acts .sec .btn.quiet', '.goal-text', 'I can already: test me');
    await press(frame);
    await goTo(frame, 'check');
    assert.equal(await now(frame).locator('.acts .sec .btn.quiet').textContent(), 'Skip');
    await lined('.acts .sec .btn.quiet', '.q', 'Skip');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});
