// npm run test:host (with the other page-tests/host*.js files)
//
// The lesson's look inside Claude's chat. The stand-in host here sends Claude's own colour tokens, light and dark, and
// paints the chat behind the frame, so the page is seen as a student sees it: no scrollbar of its own, an opening card
// that fits in one view, and cards with no fill that read as part of the conversation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, openHost as open, until, now, opened } from './harness.js';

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
// lightest background. The page cannot know either, so what it shows on them has to read on both.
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
