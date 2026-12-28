// npm run test:host (this file: node --test page-tests/host-fix-frame.js)
//
// Each card lands in view, and the host's modes behave. Inline, the chat scrolls a frame as tall as the page, so only
// the screen can say where a card opened: here the frame sits in a chat with messages above and below it, scrolled as
// the window (a phone's browser) or as a box (Claude's chat column), and the student presses each button where a thumb
// reaches it. A chat may cap the view (Claude does, at a height the page may not reach) and may slide the frame to its
// new height. Every new card opens with its heading on the screen, on a phone and in a 717px chat, and has it there
// again from the end of Contents or the settings; the next question of a card, and a second try at one, open with the
// question's words there; in full screen a card opens under the head, as a step picked in the whole lesson does, and the
// steps card's last controls stay above the host's bottom inset; inline on a phone the 3D model goes with the step in
// play, and the card's buttons with it, and a step gone over again has it in sight; under a cap the main button is in
// reach, and Try it shows its Check;
// going to full screen and back keeps the student's place, and the field being typed in; once the frame has its size,
// the chat stays where the student scrolls it; the practice page says a long step goes on and keeps to one step at a
// time; the buttons that change the view are named for what they do in any host, and a request the host turns down says
// so by its button, wherever the card is scrolled to; and in full screen on a phone a question sent to the chat offers
// the way back to it.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { useHost, results, client, load, openHost, until, opened, at, toStep, onward, back, quicksortOf, SHOTS, checkAs } from './harness.js';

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
// or as a box. cap: the most the chat lets the view be, given as Claude gives it, with the width. slides: the chat
// slides the frame to each new height, as the MCP Apps reference host does, where others change it in one step.
// smooth: the chat's own scrolls are smooth ones. Python is not fetched: a code step then says so, and its Skip still
// moves on.
async function inChat({ screen = PHONE, width = screen.width, cap = null, context = cap ? { containerDimensions: { width, maxHeight: cap } } : {}, above = 140, below = 260, scroll = 'window', touch = true, slides = false, smooth = false } = {}) {
  const host = await openHost(CAPS, { ...DARK, displayMode: 'inline', availableDisplayModes: BOTH, ...(touch ? MOBILE : {}), ...context }, { width, touch });
  host.tab.setDefaultTimeout(15000);
  await host.tab.route(/cdn\.jsdelivr\.net/, (route) => route.abort());
  await host.tab.setViewportSize(screen);
  await host.tab.evaluate(
    ([up, down, box, phone, slide, glide]) => {
      const f = document.getElementById('f');
      if (slide) f.style.transition = 'height .3s ease-out';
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
      if (glide) window.__chat().style.scrollBehavior = 'smooth';
    },
    [above, below, scroll === 'box', touch, slides, smooth],
  );
  return { ...host, screen, width, touch, smooth, cap: context.containerDimensions?.maxHeight ?? Infinity };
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
// Drawn, with the frame as tall as the page is now (up to the cap), as the chat sizes it once the page has asked; and a
// chat that scrolls smoothly has come to rest, since a press can miss a button that still moves.
async function settled(h) {
  await frames(h.frame);
  if (h.full) return frames(h.frame, 3);
  await until(
    async () => ({ page: await h.frame.evaluate(() => Math.ceil(document.documentElement.getBoundingClientRect().height)), asked: h.seen.sizes.at(-1), shown: await h.tab.evaluate(() => document.getElementById('f').getBoundingClientRect().height) }),
    ({ page, asked, shown }) => asked === page && shown === Math.min(page, h.cap),
    'the frame to take the height the page asks for',
  );
  await frames(h.frame, 3);
  if (!h.smooth) return;
  await h.tab.evaluate(async () => {
    let [still, last] = [0, -1];
    while (still < 10) {
      await new Promise(requestAnimationFrame);
      const now = window.__chat().scrollTop;
      still = now === last ? still + 1 : 0;
      last = now;
    }
  });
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
// The parts of the open card named here (by selector): where they are on the screen, what of the frame is in sight
// there (between what sticks to its ends once the page has scrolled in it: the head, and the card's foot), and the parts
// that are not wholly in sight.
async function inSight(h, parts) {
  const frame = await h.tab.evaluate(() => {
    const r = document.getElementById('f').getBoundingClientRect();
    return { top: r.top, bottom: r.bottom };
  });
  const foot = await stuckFoot(h);
  const sight = [Math.max(0, frame.top, (await onScreen(h, '#head')).bottom), Math.min(h.screen.height, frame.bottom)].map(Math.round);
  const boxes = {};
  for (const [name, selector] of Object.entries(parts)) boxes[name] = await onScreen(h, `.step[data-state="now"] ${selector}`);
  const under = async (name) => foot && !(await inFoot(h, `.step[data-state="now"] ${parts[name]}`));
  const out = [];
  for (const name of Object.keys(parts)) if (!wholly(h, boxes[name], sight[0], (await under(name)) ? foot.top : sight[1])) out.push(name);
  return { ...boxes, sight, foot, out };
}
// The foot of what is open while it sticks to the end of the view, over what goes on below; and whether a part is in it.
const stuckFoot = (h) => onScreen(h, '.step[data-state="now"] .acts.stuck, .panel:not([hidden]) .acts.stuck');
const inFoot = (h, selector) => h.frame.evaluate((s) => Boolean(document.querySelector(s)?.closest('.acts.stuck')), selector);
// A button brought where a thumb reaches it: what scrolls (the chat inline, the page in full screen) scrolls until the
// button sits this far down the screen, at 85% of its height, or over the foot that sticks there; one in that foot is in
// reach already. Past the foot of a frame the chat caps, the page scrolls in its frame first.
async function reach(h, selector, down = 0.85) {
  assert.ok(await onScreen(h, selector), `${selector} to press`);
  if (await inFoot(h, selector)) return;
  const foot = await stuckFoot(h);
  if (!h.full) await h.frame.evaluate((s) => scrollBy(0, Math.max(0, document.querySelector(s).getBoundingClientRect().bottom - innerHeight)), selector);
  const by = Math.round((await onScreen(h, selector)).bottom - Math.min(h.screen.height * down, foot ? foot.top - 8 : Infinity));
  if (h.full) await h.frame.evaluate((px) => scrollBy(0, px), by);
  else await h.tab.evaluate((px) => window.__chat().scrollBy({ top: px, behavior: 'instant' }), by);
}
// And pressed there.
async function thumb(h, selector, down) {
  await reach(h, selector, down);
  await pressHere(h, selector);
}
// A button pressed where it is on the screen now, and the page settled after it; or only pressed, where it moves the view
// (shownAs then waits for that).
async function pressHere(h, selector) {
  await pressOnly(h, selector);
  await settled(h);
}
async function pressOnly(h, selector) {
  const s = await onScreen(h, selector);
  if (h.touch) await h.tab.touchscreen.tap(s.x, (s.top + s.bottom) / 2);
  else await h.tab.mouse.click(s.x, (s.top + s.bottom) / 2);
}
const frameHeight = (h) => h.tab.evaluate(() => Math.round(document.getElementById('f').getBoundingClientRect().height));
// A host that has yet to move the frame: it stays where it is, as tall as it is, until the test lets it go.
async function hold(h) {
  await h.tab.evaluate(() => {
    const f = document.getElementById('f');
    const rule = document.createElement('style');
    rule.id = 'held';
    rule.textContent = `#f { position: ${getComputedStyle(f).position} !important; height: ${f.offsetHeight}px !important; }`;
    document.head.append(rule);
  });
  return async () => {
    await h.tab.evaluate(() => document.getElementById('held').remove());
    await settled(h);
  };
}
// A host that moves the view: out of the chat to fill the screen, and back to its place there, with the chat scrolled
// as it was. late: the frame moves first, and the host says how it shows the view once it is on its way, as Claude's
// docs have it. insets: its bars over the full screen. Returns the move, for the host's own button; the page's buttons
// ask for it.
function moves(h, { late = false, insets = null } = {}) {
  const chat = h.cap < Infinity ? { width: h.width, maxHeight: h.cap } : {};
  const move = async (mode) => {
    const full = mode === 'fullscreen';
    const from = await frameHeight(h);
    const to = full ? h.screen.height : Math.min(h.seen.sizes.at(-1), h.cap);
    await h.tab.evaluate(([out, px]) => {
      const f = document.getElementById('f');
      if (out) {
        const place = document.createElement('div');
        place.id = 'place';
        place.style.height = `${f.offsetHeight}px`;
        f.after(place);
        Object.assign(f.style, { position: 'fixed', top: '0', left: '0' });
      } else {
        f.style.position = 'static';
        document.getElementById('place').remove();
      }
      if (px) f.style.height = `${px}px`;
    }, [full, late ? to : 0]);
    if (late) {
      // The page has seen its size change, where it does, by the time it is told.
      await until(() => h.frame.evaluate(() => innerHeight), (px) => px !== from || to === from, 'the frame on its way');
      await frames(h.frame);
    }
    h.full = full;
    h.setContext({ displayMode: mode, containerDimensions: full ? { width: h.width, height: h.screen.height } : chat, ...(insets ? { safeAreaInsets: full ? insets : { top: 0, right: 0, bottom: 0, left: 0 } } : {}) });
  };
  h.bridge.onrequestdisplaymode = async ({ mode }) => {
    h.seen.modes.push(mode);
    await move(mode);
    return { mode };
  };
  return move;
}
// A press on a button of the host's own, out in the chat, as on Claude's icon over a view: it takes the keyboard.
async function pressHost(h) {
  await h.tab.evaluate(() => {
    if (document.getElementById('icon')) return;
    const b = document.body.appendChild(document.createElement('button'));
    b.id = 'icon';
    b.style.cssText = 'position:fixed;right:0;bottom:0;width:24px;height:24px;z-index:9';
  });
  await h.tab.locator('#icon').click();
  await until(() => h.frame.evaluate(() => document.hasFocus()), (has) => !has, 'the keyboard to be in the chat');
}
// The view shown this way: the page has heard so (heard), and the frame has the size that goes with it (shownAs).
const heard = (h, mode) => until(() => h.frame.evaluate(() => document.documentElement.dataset.display), (d) => d === mode, `the page to be ${mode}`);
async function shownAs(h, mode) {
  await heard(h, mode);
  if (mode === 'fullscreen') await until(() => h.frame.evaluate(() => innerHeight), (px) => px === h.screen.height, 'the frame to fill the screen');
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
      // Where the main button is something to do on the step itself, a move to watch or a clip to load: its Next line.
      next: () => (/^(Play|Load my clip|Film my try)$/.test(card.querySelector('.acts [data-primary]').textContent.trim()) ? [document.getElementById('next')].find(shown) : null),
      // Under "Where did it go wrong?": the third step.
      'wrong:3': () => [card.querySelectorAll('.went-wrong button')[2]].find(shown),
      // In the recap: another go at the first step under "Go over these".
      again: () => [card.querySelector('.look-again .btn-row[title="Try again"]')].find(shown),
      // The next step's number in the rail.
      onward: () => [document.querySelector('#chips [aria-current="step"]')?.closest('li')?.nextElementSibling?.querySelector('button')].find(shown),
    };
    const pick = want.map((k) => find[k]?.() ?? (k.startsWith('text:') ? [...card.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(k.slice(5)) && shown(b)) : null)).find(Boolean);
    if (!pick) return null;
    const n = String(Number(document.body.dataset.presses ?? 0) + 1);
    pick.dataset.press = n;
    document.body.dataset.presses = n;
    return { selector: `[data-press="${n}"]`, text: pick.textContent.trim() || pick.getAttribute('aria-label') };
  }, kinds);
async function tap(h, kinds, down) {
  const press = await mark(h.frame, kinds);
  assert.ok(press, `a button to press: ${kinds.join(' or ')}`);
  await thumb(h, press.selector, down);
  return press;
}
// On to the next step whatever its card asks: by its number in the rail, or on a phone by its row in Contents.
async function goOn(h) {
  const next = await mark(h.frame, ['onward']);
  if (next) return pressHere(h, next.selector);
  await thumb(h, '#segs');
  const here = await h.frame.evaluate(() => [...document.querySelectorAll('#map-list > li')].findIndex((li) => li.querySelector('[aria-current="step"]')));
  await thumb(h, `#map-list > li:nth-child(${here + 2}) .map-row`, 0.6);
}
// To a step, pressing where a thumb reaches: each card's main button, or the Next line of one with a move to watch.
async function walkTo(h, id) {
  while ((await at(h.frame)) !== id) await tap(h, ['next', 'main']);
}
// Walks the lesson to its recap, pressing where a thumb reaches: Skip where the card has it, else its main button (the
// Next line on a card with a move to watch or a clip to load), else the rail's next number. Each press: the card it left
// and the one open after it, what was pressed, and where the open card's header, its main button and the head are on the
// screen.
async function walk(h, { shot = null, record = null } = {}) {
  const presses = [];
  for (let n = 0; n < 90 && (await at(h.frame)) !== 'step-recap'; n++) {
    const from = await at(h.frame);
    const press = await tap(h, ['skip', 'next', 'main', 'onward']);
    const to = await at(h.frame);
    const head = await onScreen(h, `#${to} .cell-h`);
    presses.push({ from, to, after: press.text, head, main: await onScreen(h, `#${to} .acts [data-primary]`), bar: await onScreen(h, '#head'), room: await onScreen(h, '#room'), ...(record ? await record(to) : {}) });
    if (shot && to === shot.at && from !== to) await snap(h, shot.name);
  }
  assert.equal(await at(h.frame), 'step-recap', 'the walk reaches the recap');
  return presses;
}
const landings = (presses) => presses.filter((p) => p.to !== p.from);
const brief = (p) => ({ to: p.to, after: p.after, head: p.head && [p.head.top, p.head.bottom] });
// A stand-in for a Commons photo, as wide and tall as the lesson says.
const picture = (w, h) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#6C8EA8"/><circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) / 4}" fill="#D9A441"/></svg>`);
const PHOTO = { lesson: { file: 'Stand-in.jpg', src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/Stand-in.jpg/960px-Stand-in.jpg', page: 'https://commons.wikimedia.org/wiki/File:Stand-in.jpg', width: 960, height: 540, author: 'A. Person', license: 'CC BY-SA 4.0', alt: 'What it looks like done', caption: 'What it looks like done' } };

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

// As the MCP Apps reference host has it: a cap the page doesn't reach, and the frame slides to each new height.
for (const [screen, width] of [[PHONE, 390], [{ width: 760, height: 700 }, 717]]) {
  test(`inline at ${width}px, in a chat with a cap taller than the page that slides the frame to its height, every card of balisong-y2k opens with its heading on the screen`, { timeout: 180000 }, async () => {
    const h = await inChat({ screen, width, touch: width < 600, cap: 6000, slides: true, below: 900 });
    try {
      await teach(h, 'balisong-y2k');
      const cards = landings(await walk(h));
      assert.ok(cards.length >= 8, `the walk opened ${cards.length} cards`);
      assert.deepEqual(cards.filter((p) => !wholly(h, p.head)).map(brief), [], `cards that opened with their heading off the screen, of ${cards.length}`);
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  });
}

// A card slides in as it opens, up by 6px, where the student hasn't asked for less motion.
test('inline on a phone, with messages below, a row picked from the list of steps opens its card with its heading on the screen, down the lesson and back up', { timeout: 120000 }, async () => {
  for (const options of [{}, { cap: 600 }]) {
    const h = await inChat({ below: 900, scroll: 'box', ...options });
    try {
      await teach(h, 'balisong-y2k');
      await tap(h, ['main']);
      const n = await h.frame.locator('#map-list .map-row').count();
      const picks = [...Array(n - 2).keys()].map((k) => k + 2);
      for (const k of [...picks, ...picks.map((p) => p - 1).reverse()]) {
        await thumb(h, '#segs');
        await thumb(h, `#map-list > li:nth-child(${k + 1}) .map-row`, 0.6);
        const card = await at(h.frame);
        const head = await onScreen(h, `#${card} .cell-h`);
        assert.ok(wholly(h, head), `${card}, row ${k}, under a cap of ${h.cap}: ${JSON.stringify(head)}`);
      }
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  }
});

test('with motion on, a card that comes to rest with its heading a few pixels above the screen is brought onto it', { timeout: 60000 }, async () => {
  for (const above of [2, 5]) {
    const h = await inChat({ screen: { width: 760, height: 700 }, width: 717, touch: false, below: 900 });
    try {
      await h.tab.emulateMedia({ reducedMotion: 'no-preference' });
      const still = () => h.frame.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
      await teach(h, 'quicksort');
      // Slowed down, so that the page looks for the heading while the card still fades in.
      await h.frame.evaluate(() => document.documentElement.style.setProperty('--ds-dur-2', '1s'));
      while ((await at(h.frame)) !== 'step-check') await tap(h, [(await at(h.frame)) === 'step-run' ? 'onward' : 'main']);
      await still();
      // Scrolled so that this card's heading is just past the top of the screen: the next one's comes to the same place.
      const { top } = await onScreen(h, '.step[data-state="now"] .cell-h');
      await h.tab.evaluate((px) => (window.__chat().scrollTop += px), top + above);
      await pressHere(h, (await mark(h.frame, ['skip'])).selector);
      assert.equal(await at(h.frame), 'step-vs');
      await still();
      const head = await onScreen(h, '.step[data-state="now"] .cell-h');
      assert.ok(wholly(h, head), `from ${above}px above the screen: ${JSON.stringify(head)}`);
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  }
});

// ---- the next question, in the same card --------------------------------------------------------------------------

// Next question stands under the last one's comment, which can be long: the page is far down the card when it is pressed.
for (const [where, start, pace] of [
  ['inline on a phone', () => inChat({ below: 900, scroll: 'box' })],
  ['inline on a phone, in a chat that caps the frame at 600px', () => inChat({ below: 900, scroll: 'box', cap: 600 })],
  ['inline at 717px', () => inChat({ screen: { width: 760, height: 700 }, width: 717, touch: false, below: 900 })],
  ["in full screen on a phone, under Claude's header and message box", () => fullScreen({ insets: CLAUDE_BARS })],
  ["in the whole lesson, in full screen on a phone, under Claude's header and message box", () => fullScreen({ insets: CLAUDE_BARS }), 'page'],
]) {
  test(`${where}, the next question opens with its words in sight, and so does a second try at one`, { timeout: 90000 }, async () => {
    const h = await start();
    try {
      const { lesson } = results['balisong-y2k'].result.structuredContent;
      const blocks = ['parts', 'check'].map((id) => lesson.blocks.find((b) => b.id === id));
      await teach(h, 'balisong-y2k', { lesson: { ...lesson, blocks, ...(pace ? { pace } : {}) } });
      if (!pace) await walkTo(h, 'step-check');
      const main = '#step-check > .cell > .acts [data-primary]';
      const press = async (words) => {
        assert.equal(await h.frame.locator(`${main} .go-label`).textContent(), words);
        await thumb(h, main);
      };
      const seen = async (what, parts = { count: '.eyebrow:has(+ * .q)', words: '.q' }) => {
        const s = await inSight(h, parts);
        assert.deepEqual(s.out, [], `${what}: ${JSON.stringify(s)}`);
      };
      // The page deals the answers out: which stands where comes from their words.
      const { options, answer } = blocks[1].questions[0];
      const dealt = await h.frame.locator('#step-check .opt').allTextContents();
      const right = dealt.findIndex((text) => text.includes(options[answer]));
      assert.ok(right >= 0, `the right one of ${JSON.stringify(dealt)}`);
      const option = (i) => `#step-check .opt:nth-child(${i + 1})`;
      await thumb(h, option(right ? 0 : 1));
      await press('Check');
      await press('Try again');
      await seen('a second try at the first', { words: '.q' });
      await thumb(h, option(right));
      await press('Check');
      await press('Next question');
      await seen('the second question');
      const beside = async (words) => {
        assert.equal((await h.frame.locator('#step-check > .cell > .acts .sec button').first().textContent()).trim(), words);
        await thumb(h, '#step-check > .cell > .acts .sec button');
      };
      await thumb(h, '#step-check .moves button:not(:disabled)');
      await press('Check');
      await beside('Need a hint?');
      await thumb(h, '#step-check .moves button:not(:disabled)');
      await press('Check');
      await beside('Show answer');
      await press('Next question');
      await seen('the third question');
      for (const list of await h.frame.locator('#step-check select').all()) await list.selectOption({ index: 1 });
      await press('Check');
      await press('Try again');
      await seen('a second try at the third', { words: '.q' });
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  });
}

// ---- back from Contents and the settings, in the chat -----------------------------------------------------------

// Where the chat gives the frame all of the page's height, the end of a long Contents is further down the chat than the
// step in whose place it is, and so can the end of the settings be; under a cap the page scrolls in its frame, and the
// chat past the frame's top. The step comes back onto the screen from there.
// (From 600px the steps' names are beside their numbers, and only the settings take the card's place.)
for (const [screen, width] of [[PHONE, 390], [{ width: 760, height: 700 }, 590], [{ width: 760, height: 700 }, 717]]) {
  const phone = width < 600;
  const from = phone ? 'the end of Contents, by its button, by its own row there and by Esc, and from the end of the settings' : 'the end of the settings';
  for (const [chat, options] of [['with no cap', { scroll: 'box' }], ['with a cap taller than the page that slides the frame to its height', { cap: 6000, slides: true }], ['that caps the frame at 600px', { cap: 600 }]]) {
    test(`inline at ${width}px, in a chat ${chat}, the step is back on the screen from ${from}`, { timeout: 120000 }, async () => {
      const h = await inChat({ screen, width, touch: phone, below: 900, ...options });
      const heading = () => onScreen(h, '#step-vs-2 .cell-h');
      try {
        await teach(h, 'quicksort', { lesson: { ...results.quicksort.result.structuredContent.lesson, ...quicksortOf(12) } });
        await toStep(h.frame, 9);
        for (const [way, opener, down, key] of [
          ...(phone
            ? [
                ['Back to step 9', '#segs', '#map-back'],
                ['the row of step 9', '#segs', '#map-list [aria-current="step"]'],
                ['Esc', '#segs', '#map-back', 'Escape'],
              ]
            : []),
          ['Done', '#settings-btn', '#settings-done'],
        ]) {
          await h.frame.evaluate(() => scrollTo(0, 24)); // a little down its frame, where it scrolls there
          await thumb(h, opener, 0.4);
          await reach(h, down, 0.4);
          assert.ok((await onScreen(h, '#head')).bottom < 0, `${way}: the head is off the screen from there`);
          if (key) await h.tab.keyboard.press(key);
          else await pressOnly(h, down);
          await until(heading, (box) => wholly(h, box), `${way} to bring the heading of step 9 back onto the screen`, 3000);
          await settled(h);
          assert.ok(wholly(h, await heading()), `${way}: ${JSON.stringify(await heading())}`);
        }
        assert.equal(await at(h.frame), 'step-vs-2');
        assert.deepEqual(errors(h), []);
      } finally {
        await h.tab.close();
      }
    });
  }
}

test('in the chat, Contents and the settings, opened by a button at the foot of the screen, come onto the screen: the row of the step they are on, and the heading', { timeout: 60000 }, async () => {
  for (const [screen, width] of [[PHONE, 390], [{ width: 760, height: 700 }, 590], [{ width: 760, height: 700 }, 717]]) {
    const h = await inChat({ screen, width, touch: width < 600, above: screen.height - 40, below: 900 });
    try {
      await teach(h, 'quicksort');
      await tap(h, ['main']);
      for (const [opener, part] of [['#settings-btn', '#settings-h'], ...(width < 600 ? [['#segs', '#map-list [aria-current="step"]']] : [])]) {
        await reach(h, opener, 0.98);
        await pressOnly(h, opener);
        await until(() => onScreen(h, part), (box) => wholly(h, box), `${part} on the screen at ${width}px`, 3000);
        await h.tab.keyboard.press('Escape');
        await settled(h);
      }
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  }
});

test('in the chat, a lesson started over from the end of the settings opens with its heading on the screen', { timeout: 60000 }, async () => {
  for (const [screen, width] of [[PHONE, 390], [{ width: 760, height: 700 }, 717]]) {
    const h = await inChat({ screen, width, touch: width < 600, below: 900 });
    try {
      await teach(h, 'quicksort');
      await tap(h, ['main']);
      await thumb(h, '#settings-btn', 0.4);
      await thumb(h, '#restart > button', 0.3);
      await thumb(h, '#restart .confirm button', 0.3);
      assert.equal(await at(h.frame), 'step-goal');
      const head = await onScreen(h, '#step-goal .cell-h');
      assert.ok(wholly(h, head), `at ${width}px: ${JSON.stringify(head)}`);
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  }
});

// ---- phone-3: in full screen on a phone, under the head and above the host's bottom inset ----------------------

for (const insets of [null, CLAUDE_BARS]) {
  test(`in full screen on a phone${insets ? ", under Claude's header and message box," : ''} every card of balisong-y2k opens under the head, and the steps card brings Next or Check above the bottom inset wherever it fits with the step`, { timeout: 180000 }, async () => {
    const h = await fullScreen({ insets });
    try {
      await teach(h, 'balisong-y2k');
      // On the steps card: the stuck model, and the step in play (or the Try it box) under it.
      const record = async (to) => (to !== 'step-how' ? {} : { model: await onScreen(h, '#step-how .steps-rig'), step: (await onScreen(h, '#step-how .try-it:not([hidden])')) ?? (await onScreen(h, '#step-how .step-list button[aria-current="step"]')) });
      const presses = await walk(h, { record, ...(insets ? { shot: { at: 'step-how', name: 'fix-frame-full' } } : {}) });
      const foot = h.screen.height - h.insets.bottom;
      const under = landings(presses).filter((p) => !wholly(h, p.head, Math.max(h.insets.top, p.bar?.bottom ?? 0), foot));
      assert.deepEqual(under.map((p) => ({ ...brief(p), bar: p.bar && [p.bar.top, p.bar.bottom] })), [], 'cards that opened with their header under the head');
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

// A lesson written to show whole (pace: "page") has every card open from the start, and none of them lands: the list
// of steps scrolls the page to the one picked.
for (const [where, start] of [
  ['in full screen on a phone', () => fullScreen()],
  ["in full screen on a phone, under Claude's header and message box", () => fullScreen({ insets: CLAUDE_BARS })],
  ['in a 420px side panel', () => fullScreen({ screen: { width: 420, height: 800 }, touch: false })],
]) {
  test(`${where}, a step picked in Contents in a lesson that shows whole opens with its header just under the head`, { timeout: 60000 }, async () => {
    const h = await start();
    try {
      await teach(h, 'quicksort', { lesson: { ...results.quicksort.result.structuredContent.lesson, pace: 'page' } });
      const ids = await h.frame.evaluate(() => [...document.querySelectorAll('.step')].map((s) => s.id));
      assert.equal(await h.frame.locator('.step[data-state="now"]').count(), ids.length, 'every card is open');
      for (const k of [3, 5, 2]) {
        await pressHere(h, '#segs');
        await thumb(h, `#map-list > li:nth-child(${k + 1}) .map-row`, 0.6);
        const [bar, head] = [await onScreen(h, '#head'), await onScreen(h, `#${ids[k]} .cell-h`)];
        const said = `${ids[k]}: ${JSON.stringify({ bar, head })}`;
        assert.ok(wholly(h, head, bar.bottom, h.screen.height - h.insets.bottom), `its header is clear of the bar: ${said}`);
        assert.ok(head.top - bar.bottom < 40, `and just under it: ${said}`);
        if (k === 3 && h.insets.top) await snap(h, 'fix-frame-whole');
      }
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  });
}

test('in the whole lesson, Try it brings its own box and Check into view, whichever card the list is on', { timeout: 60000 }, async () => {
  const h = await fullScreen({ screen: { width: 717, height: 700 }, touch: false });
  try {
    await teach(h, 'balisong-y2k', { lesson: { ...results['balisong-y2k'].result.structuredContent.lesson, pace: 'page' } });
    const main = '#step-how .acts [data-primary]';
    for (let i = 0; i < 4; i++) await thumb(h, main, 0.97);
    assert.equal(await h.frame.evaluate(() => document.querySelectorAll('.step')[0].id), 'step-goal');
    const field = await onScreen(h, '#step-how .try-it input');
    const check = await onScreen(h, main);
    assert.ok(wholly(h, field) && wholly(h, check), JSON.stringify({ field, check }));
    assert.deepEqual(errors(h), []);
  } finally {
    await h.tab.close();
  }
});

// ---- phone-5: inline on a phone, the 3D model goes with the step in play --------------------------------------

// Where the card's buttons are: at its foot, or in the list with the step in play.
const buttonsIn = (h) =>
  h.frame.evaluate(() => {
    const acts = document.querySelector('.step[data-state="now"] .acts');
    const row = acts.closest('.step-list > li');
    return !row ? 'the foot' : row.querySelector(':scope > [aria-current="step"]') ? 'the step in play' : 'another step';
  });
// In the list they are the last of the step in play, right under all it says and shows, on its words' edge.
async function withButtons(h, what) {
  assert.equal(await buttonsIn(h), 'the step in play', what);
  const place = await h.frame.evaluate(() => {
    const acts = document.querySelector('.step[data-state="now"] .step-list .acts');
    const [box, over, words] = [acts, acts.previousElementSibling, acts.parentElement.querySelector(':scope > button > span')].map((e) => e.getBoundingClientRect());
    return { last: acts.parentElement.lastElementChild === acts, under: box.top - over.bottom, edge: box.left - words.left };
  });
  assert.ok(place.last && place.under >= 8 && place.under <= 20 && Math.abs(place.edge) <= 1, `${what}: ${JSON.stringify(place)}`);
}

// In a chat with no cap the frame is as tall as the page; under one the page doesn't reach (Claude gives every view in
// the chat a maxHeight) it is too; and past one the page is cut there, and scrolls in its frame only as the page makes
// it: on a phone Claude keeps a finger's scroll for the chat.
for (const [chat, options] of [
  ['with no cap', {}],
  ['with a cap taller than the page', { cap: 2000 }],
  ['with a cap taller than the page that slides the frame to its height', { cap: 2000, slides: true }],
  ['with a 600px cap', { cap: 600 }],
  ['with a 500px cap', { cap: 500 }],
]) {
  test(`inline on a phone, in a chat ${chat}, the 3D model goes with the step in play: after each Next, after Try it and after a pick of where it went wrong, the model and the step are in sight together, and so is Check once there is a count`, { timeout: 120000 }, async () => {
    const h = await inChat({ below: 900, scroll: 'box', ...options });
    try {
      await teach(h, 'balisong-y2k');
      const how = results['balisong-y2k'].args.lesson.blocks.find((b) => b.type === 'steps');
      await walkTo(h, `step-${how.id}`);
      const seen = async (what) => {
        const s = await inSight(h, { model: '.rig-stage', step: '.step-list button[aria-current="step"]', next: '.acts [data-primary]' });
        const fits = s.next.bottom - s.model.top <= s.sight[1] - s.sight[0];
        assert.deepEqual(s.out.filter((part) => fits || part !== 'next'), [], `${what}: ${JSON.stringify(s)}`);
        assert.ok(s.model.bottom <= s.step.top + 1, `the model is above the step in play, ${what}: ${JSON.stringify(s)}`);
        await withButtons(h, what);
      };
      for (let i = 1; i < how.items.length; i++) {
        await tap(h, ['main']);
        await seen(`after Next to step ${i + 1}`);
        if (i === 2 && options.cap === 2000 && !options.slides) await snap(h, 'fix-frame-model');
      }
      // Previous goes back the same way, with the keyboard still on it.
      await tap(h, ['text:Previous']);
      await seen(`after Previous to step ${how.items.length - 1}`);
      assert.equal(await h.frame.evaluate(() => document.activeElement.textContent.trim()), 'Previous');
      await tap(h, ['main']);
      // Try it: the whole move once more, over the count box, whose field has the keyboard; and Check. Under a cap too low
      // for them all, the field comes first, then the model.
      await tap(h, ['main']);
      const tried = await inSight(h, { field: '.try-it input', ...(options.cap === 500 ? {} : { model: '.rig-stage' }), ...(options.cap < 700 ? {} : { check: '.acts [data-primary]' }) });
      assert.deepEqual(tried.out, [], `Try it: ${JSON.stringify(tried)}`);
      assert.equal(await buttonsIn(h), 'the foot', 'Try it is no step of the list: its buttons are at the foot of the card');
      if (options.cap === 2000 && !options.slides) await snap(h, 'fix-frame-try');
      // With a count to check, Check is in sight with the field.
      await h.frame.locator('.step[data-state="now"] .try-it input').pressSequentially('5');
      await settled(h);
      const typed = await inSight(h, { field: '.try-it input', check: '.acts [data-primary]' });
      assert.deepEqual(typed.out, [], `with a count typed: ${JSON.stringify(typed)}`);
      // Under the target, the step that went wrong opens again with the model above it.
      await tap(h, ['main']);
      await until(() => h.frame.locator('.step[data-state="now"] .band').textContent(), (t) => /^5 of 10 worked/.test(t), 'the count marked');
      await tap(h, ['wrong:3']);
      await until(() => h.frame.evaluate(() => [...document.querySelectorAll('.step[data-state="now"] .step-list > li > button')].findIndex((b) => b.getAttribute('aria-current') === 'step')), (k) => k === 2, 'step 3 in play again');
      await settled(h);
      await seen('after picking step 3');
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  });
}

test('inline at 717px, a step gone over again, from the list of where it went wrong, has the model in sight beside it, and the way on', { timeout: 60000 }, async () => {
  const h = await inChat({ screen: { width: 760, height: 800 }, width: 717, touch: false, below: 900 });
  try {
    await teach(h, 'balisong-y2k');
    await walkTo(h, 'step-how');
    for (let i = 0; i < 4; i++) await tap(h, ['main']);
    await h.frame.locator('#step-how .try-it input').fill('5');
    await tap(h, ['main']);
    await tap(h, ['wrong:3']);
    const s = await inSight(h, { model: '.rig-stage', step: '.step-list button[aria-current="step"]', next: '.acts [data-primary]' });
    assert.deepEqual(s.out, [], JSON.stringify(s));
    assert.deepEqual(errors(h), []);
  } finally {
    await h.tab.close();
  }
});

test('inline on a phone, a step taller than the view, with a photo of its own, shows from its model and its words down', { timeout: 60000 }, async () => {
  const media = { 'how:2': { ...PHOTO.lesson, width: 600, height: 800 } };
  for (const options of [{ cap: 600 }, { screen: { width: 390, height: 600 }, cap: 2000 }]) {
    const h = await inChat({ below: 900, scroll: 'box', ...options });
    try {
      await h.tab.route(/upload\.wikimedia\.org/, (route) => route.fulfill({ contentType: 'image/svg+xml', body: picture(600, 800) }));
      await teach(h, 'balisong-y2k', { media });
      await walkTo(h, 'step-how');
      for (let i = 0; i < 2; i++) await tap(h, ['main']);
      const px = await h.frame.evaluate(() => document.querySelector('#step-how .step-list > li:has(> [aria-current="step"])').offsetHeight);
      assert.ok(px > 600, `the step, with its model, is ${px}px tall`);
      const s = await inSight(h, { model: '.rig-stage', step: '.step-list button[aria-current="step"]' });
      assert.deepEqual(s.out, [], JSON.stringify({ ...options, ...s }));
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  }
});

// The same list without the model: a photo in a step makes it as long, one with neither fits the screen with its buttons
// at its foot, and from 600px, or in full screen, they are at the foot of any.
test('inline on a phone, the buttons go with the step in play in a list with photos too, and are at the foot of a list with none; at the foot of both in a wider chat and in full screen', { timeout: 90000 }, async () => {
  const photo = { ...PHOTO.lesson, width: 800, height: 600 };
  const { lesson } = results['balisong-y2k'].result.structuredContent;
  const how = lesson.blocks.find((b) => b.id === 'how');
  const flat = { ...lesson, blocks: [{ ...how, diagram: undefined, tries: undefined, items: how.items.map(({ rig, t, highlight, ...item }) => item) }] };
  for (const [start, media, where] of [
    [() => inChat({ below: 900, scroll: 'box' }), { 'how:0': photo, 'how:2': photo }, 'the step in play'],
    [() => inChat({ below: 900, scroll: 'box' }), {}, 'the foot'],
    [() => inChat({ screen: { width: 760, height: 800 }, width: 717, touch: false, below: 900 }), { 'how:0': photo }, 'the foot'],
    [() => fullScreen(), { 'how:0': photo }, 'the foot'],
  ]) {
    const h = await start();
    try {
      await h.tab.route(/upload\.wikimedia\.org/, (route) => route.fulfill({ contentType: 'image/svg+xml', body: picture(800, 600) }));
      await teach(h, 'balisong-y2k', { lesson: flat, media });
      await walkTo(h, 'step-how');
      assert.equal(await h.frame.locator('#step-how .steps-rig').count(), 0, 'no model here');
      const said = `${where}, at ${h.width ?? h.screen.width}px, ${Object.keys(media).length} photos`;
      const next = '#step-how .acts [data-primary]';
      for (let i = 0; i < how.items.length; i++) {
        if (i) await tap(h, ['main']);
        assert.equal(await h.frame.locator('#step-how .step-list button[aria-current="step"]').evaluate((b) => [...b.closest('ol').children].indexOf(b.parentElement)), i);
        assert.equal(await buttonsIn(h), where, `step ${i + 1}: ${said}`);
        if (where === 'the step in play') await withButtons(h, `step ${i + 1}: ${said}`);
        const s = await inSight(h, { step: '.step-list button[aria-current="step"]', next: '.acts [data-primary]' });
        if (i) assert.deepEqual(s.out, [], `the step and the way on are in sight, step ${i + 1}: ${said}: ${JSON.stringify(s)}`);
      }
      // The keyboard goes with them: Previous again and again, by the same key.
      await h.frame.locator('#step-how .acts').getByRole('button', { name: 'Previous' }).focus();
      for (let i = how.items.length - 1; i > 0; i--) {
        const has = await h.frame.evaluate(() => document.activeElement.textContent.trim());
        assert.equal(has, 'Previous', `on step ${i + 1}: ${said}`);
        await h.frame.locator(':focus').press('Enter');
        await settled(h);
      }
      assert.ok(await h.frame.locator(next).evaluate((b) => b === document.activeElement), `on the first step, where there is no Previous, it is on Next: ${said}`);
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  }
});

for (const late of [false, true]) {
  test(`going to full screen on a phone on the 3D steps, ${late ? 'where the host moves the frame and then says so' : 'where the host says so and moves the frame'}, the model is stuck over the steps right away, and what the student was on is in view: the step in play, or what a count said`, { timeout: 90000 }, async () => {
    for (const on of ['step 3', 'step 4', 'the count']) {
      const h = await inChat({ below: 900, scroll: 'box', slides: !late });
      try {
        await teach(h, 'balisong-y2k');
        await walkTo(h, 'step-how');
        for (let i = 0; i < { 'step 3': 2, 'step 4': 3, 'the count': 4 }[on]; i++) await tap(h, ['main']);
        if (on === 'the count') {
          await h.frame.locator('#step-how .try-it input').fill('5');
          await tap(h, ['main']);
        }
        moves(h, { late, insets: CLAUDE_BARS });
        // The head sticks there, and the host may answer before the page has drawn it: each scroll on the way has to go by
        // the place the model stays at, 8px under the head, or the model ends up over the step.
        await h.frame.evaluate(() => {
          const [bar, figure, scroll] = [document.getElementById('head'), document.querySelector('#step-how .steps-rig'), window.scrollBy.bind(window)];
          window.__scrolls = [];
          window.scrollBy = (...by) => {
            window.__scrolls.push({ model: parseFloat(getComputedStyle(figure).top), bar: parseFloat(getComputedStyle(bar).top) + bar.offsetHeight + 8 });
            scroll(...by);
          };
        });
        // The button is in the head, at the top of the frame.
        const { top } = await onScreen(h, '#full-btn');
        await h.tab.evaluate((px) => (window.__chat().scrollTop += px), top - 60);
        await pressOnly(h, '#full-btn');
        await shownAs(h, 'fullscreen');
        const scrolls = await h.frame.evaluate(() => window.__scrolls);
        const off = scrolls.filter((s) => s.model !== s.bar);
        assert.ok(scrolls.length > 0 && !off.length, `each scroll goes by the place under the head, on ${on}: ${JSON.stringify({ scrolls: scrolls.length, off })}`);
        const [bar, model] = [await onScreen(h, '#head'), await onScreen(h, '#step-how .steps-rig')];
        const part = await onScreen(h, `#step-how ${on === 'the count' ? '.band-h' : '.step-list button[aria-current="step"]'}`);
        const said = `on ${on}: ${JSON.stringify({ bar, model, part })}`;
        const rig = await h.frame.evaluate(() => {
          const figure = document.querySelector('#step-how .steps-rig');
          return { stays: getComputedStyle(figure).position, over: figure.parentElement.className };
        });
        assert.deepEqual(rig, { stays: 'sticky', over: 'steps-body' }, said);
        const foot = h.screen.height - CLAUDE_BARS.bottom;
        assert.ok(wholly(h, part, Math.max(bar.bottom, model.bottom), foot), `in view under the model and over the message box, ${said}`);
        if (on !== 'the count') assert.ok(wholly(h, model, bar.bottom, foot), `the model is in view with it, ${said}`);
        assert.deepEqual(errors(h), []);
      } finally {
        await h.tab.close();
      }
    }
  });
}

test('to full screen on a phone and straight back by the host, the 3D steps leave the chat scrolled as it was, with the model over the step in play', { timeout: 60000 }, async () => {
  for (const late of [false, true]) {
    const h = await inChat({ below: 900, scroll: 'box', cap: 2000 });
    try {
      await teach(h, 'balisong-y2k');
      await walkTo(h, 'step-how');
      for (let i = 0; i < 3; i++) await tap(h, ['main']);
      // The student has scrolled the chat on, past the lesson.
      await h.tab.evaluate(() => (window.__chat().scrollTop = 900));
      const move = moves(h, { late });
      for (const mode of ['fullscreen', 'inline']) {
        await pressHost(h);
        await move(mode);
        await shownAs(h, mode);
      }
      assert.equal(await h.tab.evaluate(() => window.__chat().scrollTop), 900, late ? 'the frame moved first' : 'the mode came first');
      const [model, step] = [await onScreen(h, '#step-how .steps-rig'), await onScreen(h, '#step-how .step-list button[aria-current="step"]')];
      assert.ok(model.bottom <= step.top && step.top - model.bottom < 80, `the model is just over step 4: ${JSON.stringify({ model, step })}`);
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  }
});

test('a phone turned on its side on the 3D steps puts the model beside them, and turned back, over the step in play', { timeout: 60000 }, async () => {
  for (const [start, moved] of [[() => inChat({ below: 900 })], [() => fullScreen()], [() => inChat({ below: 900 }), true]]) {
    const h = await start();
    try {
      await teach(h, 'balisong-y2k');
      await walkTo(h, 'step-how');
      await tap(h, ['main']);
      if (moved) {
        // To full screen, and turned right away.
        await moves(h)('fullscreen');
        await shownAs(h, 'fullscreen');
      }
      const turn = async (width, height) => {
        h.screen = { width, height };
        await h.tab.setViewportSize(h.screen);
        await h.tab.evaluate((px) => (document.getElementById('f').style.width = `${px}px`), width);
        if (h.full) h.setContext({ containerDimensions: { width, height } });
        await until(() => h.frame.evaluate(() => innerWidth), (px) => px === width, 'the phone turned');
        await settled(h);
      };
      const boxes = async () => ({ model: await onScreen(h, '#step-how .rig-stage'), step: await onScreen(h, '#step-how .step-list button[aria-current="step"]') });
      await turn(780, 390);
      const beside = await boxes();
      assert.ok(beside.model.x < 390 && beside.step.x > 390, `side by side: ${JSON.stringify(beside)}`);
      assert.equal(await buttonsIn(h), 'the foot', 'on its side');
      await turn(390, 780);
      const over = await boxes();
      assert.ok(over.model.bottom <= over.step.top && wholly(h, over.model) && wholly(h, over.step), `the model over the step, both on the screen: ${JSON.stringify(over)}`);
      assert.equal(await buttonsIn(h), h.full ? 'the foot' : 'the step in play', 'turned back');
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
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

test('under a cap on a phone, the opening card with a photo keeps Start in the cap: the photo goes under the buttons there, and back over them when the cap is gone', { timeout: 90000 }, async () => {
  for (const name of ['quicksort', 'python-basics']) {
    const h = await inChat({ context: { containerDimensions: { maxHeight: 600 } } });
    try {
      await h.tab.route(/upload\.wikimedia\.org/, (route) => route.fulfill({ contentType: 'image/svg+xml', body: picture(960, 540) }));
      await teach(h, name, { media: PHOTO });
      await until(() => h.frame.evaluate(() => document.querySelector('#cell-goal .photo img')?.naturalWidth > 0), Boolean, 'the photo');
      await settled(h);
      const main = await mainInFrame(h.frame);
      assert.ok(!main.line && main.bottom <= main.view, `${name}: Start is in the 600px frame, with no line: ${JSON.stringify(main)}`);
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
      await walkTo(h, `step-${how.id}`);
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

// Where the chat scrolls the frame (no cap, or one the page doesn't reach), the box and Check have to come onto the
// screen, from wherever on it Try it was pressed.
for (const [chat, options] of [['with no cap', {}], ['with a cap taller than the page', { cap: 1200 }], ['with a cap taller than the page that slides the frame to its height', { cap: 1200, slides: true }], ['that scrolls smoothly', { smooth: true }]]) {
  test(`in a 717px chat ${chat}, in a 700px window, Try it brings its count box and Check onto the screen together, pressed at the foot of the screen too`, { timeout: 90000 }, async () => {
    for (const down of [0.85, 0.97]) {
      const h = await inChat({ screen: { width: 760, height: 700 }, width: 717, touch: false, below: 900, ...options });
      try {
        await teach(h, 'balisong-y2k');
        const how = results['balisong-y2k'].args.lesson.blocks.find((b) => b.type === 'steps');
        await walkTo(h, `step-${how.id}`);
        for (let i = 1; i < how.items.length; i++) await tap(h, ['main']);
        await tap(h, ['main'], down);
        const s = await inSight(h, { field: '.try-it input', check: '.acts [data-primary]' });
        assert.deepEqual(s.out, [], `pressed at ${down} of the screen: ${JSON.stringify(s)}`);
        assert.ok(await h.frame.evaluate(() => document.activeElement.matches('.try-it input')), 'the field has the keyboard');
        assert.deepEqual(errors(h), []);
      } finally {
        await h.tab.close();
      }
    }
  });
}

// In a frame the chat caps, the page scrolls in it.
test('on a phone, under a cap the page passes, Try it in steps with no 3D model opens with its heading and its field in view', { timeout: 60000 }, async () => {
  const lesson = structuredClone(results['balisong-y2k'].result.structuredContent.lesson);
  const how = lesson.blocks.find((b) => b.tries);
  for (const item of how.items) {
    delete item.rig;
    delete item.t;
  }
  how.tries.what = 'the blade shuts in one go, with no stop on the way, and both handles end in your palm with the latch closed.';
  for (const cap of [450, 500, 600]) {
    const h = await inChat({ cap, below: 900, scroll: 'box' });
    try {
      await teach(h, 'balisong-y2k', { lesson });
      await walkTo(h, `step-${how.id}`);
      assert.equal(await h.frame.locator('.steps-rig').count(), 0);
      while (!(await h.frame.locator('.try-it').isVisible())) await tap(h, ['main']);
      const s = await inSight(h, { heading: '.try-it h3', field: '.try-it input' });
      assert.deepEqual(s.out, [], `under a ${cap}px cap: ${JSON.stringify(s)}`);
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

// Two fields to be typing in. text: plain words in the card, which a tap leaves the field for.
const TYPING = [
  { name: 'quicksort', to: 'step-run', field: '.algo-practice input', text: '.algo-practice .q', typed: '1, 2, 3', open: (frame) => frame.locator('.step[data-state="now"] .algo-folds button', { hasText: 'Try one yourself' }).click() },
  { name: 'balisong-y2k', to: 'step-how', field: '.try-it input', text: '.try-it p', typed: '7', open: async (frame) => {
    for (let i = 0; i < 3; i++) await frame.locator('.step[data-state="now"] .acts [data-primary]').click();
    await frame.locator('.step[data-state="now"] .acts [data-primary]', { hasText: 'Try it' }).click();
  } },
];
// The lesson in a 717px chat with an answer half typed (c: one of the above).
async function midAnswer(c, options) {
  const h = await inChat({ screen: { width: 760, height: 800 }, width: 717, touch: false, ...options });
  await teach(h, c.name);
  await walkTo(h, c.to);
  await c.open(h.frame);
  await h.frame.locator(`.step[data-state="now"] ${c.field}`).fill(c.typed);
  await settled(h);
  return h;
}
for (const [how, way] of [
  ["by the host's own button", { by: 'host' }],
  ["by the page's button", { by: 'page' }],
  ["by the host's own button, where the host slides the frame there", { by: 'host', slides: true }],
  ["by the page's button, where the host slides the frame there", { by: 'page', slides: true }],
  ["by the host's own button, where the host moves the frame and then says so", { by: 'host', late: true }],
  ["by the page's button, where the host slides the frame there and says so on the way", { by: 'page', slides: true, late: true }],
]) {
  test(`going to full screen in the middle of an answer, ${how}, keeps the field being typed in on the screen, with the keyboard`, { timeout: 90000 }, async () => {
    for (const c of TYPING) {
      const h = await midAnswer(c, { slides: way.slides });
      try {
        const move = moves(h, way);
        if (way.by === 'host') {
          await pressHost(h);
          await move('fullscreen');
        } else await h.frame.locator('#full-btn').click();
        await shownAs(h, 'fullscreen');
        // The student types on, wherever the keyboard is.
        await h.tab.keyboard.type('0');
        const f = await fieldNow(h.frame, c.field);
        const said = `${c.name}: ${JSON.stringify(f)}`;
        assert.equal(f.value, `${c.typed}0`, `the field has the keyboard: ${said}`);
        assert.ok(f.field[0] >= 0 && f.field[1] <= f.view, `the field is in view: ${said}`);
        assert.ok(f.main[1] <= f.view, `its button is in view with it: ${said}`);
        assert.deepEqual(errors(h), []);
      } finally {
        await h.tab.close();
      }
    }
  });
}

test('going to full screen in the middle of an answer, by Expand on the line at the step\'s top, keeps the field being typed in on the screen, with the keyboard', { timeout: 60000 }, async () => {
  const c = TYPING[0];
  const h = await midAnswer(c, { cap: 800 }); // the run is taller: the line shows
  try {
    moves(h);
    await h.frame.locator('#room-btn').click();
    await shownAs(h, 'fullscreen');
    await h.tab.keyboard.type('0');
    const f = await fieldNow(h.frame, c.field);
    assert.equal(f.value, `${c.typed}0`, `the field has the keyboard: ${JSON.stringify(f)}`);
    assert.ok(f.field[0] >= 0 && f.main[1] <= f.view, `the field and its button are in view: ${JSON.stringify(f)}`);
    assert.deepEqual(errors(h), []);
  } finally {
    await h.tab.close();
  }
});

test('going to full screen after leaving a field half typed leaves it as it is, without the keyboard', { timeout: 60000 }, async () => {
  for (const c of TYPING) {
    const h = await midAnswer(c);
    try {
      await h.frame.locator(`.step[data-state="now"] ${c.text}`).first().click();
      moves(h);
      await h.frame.locator('#full-btn').click();
      await shownAs(h, 'fullscreen');
      await h.tab.keyboard.type('0');
      const f = await fieldNow(h.frame, c.field);
      assert.ok(!f.focused && f.value === c.typed, `a field the student left doesn't take the keyboard back: ${c.name}: ${JSON.stringify(f)}`);
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  }
});

test('an answer typed on as the view goes to full screen, before the frame has its size there, stays in view with its button', { timeout: 60000 }, async () => {
  for (const c of TYPING) {
    const h = await midAnswer(c);
    try {
      moves(h);
      const letGo = await hold(h);
      await h.frame.locator('#full-btn').click();
      await heard(h, 'fullscreen');
      await h.tab.keyboard.type('0');
      await letGo();
      await shownAs(h, 'fullscreen');
      const f = await fieldNow(h.frame, c.field);
      const said = `${c.name}: ${JSON.stringify(f)}`;
      assert.equal(f.value, `${c.typed}0`, said);
      assert.ok(f.field[0] >= 0 && f.field[1] <= f.view, `the field is in view: ${said}`);
      assert.ok(f.main[1] <= f.view, `its button is in view with it: ${said}`);
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  }
});

test('moved to a side panel in the middle of an answer, the field stays in view as the panel changes size, until the student scrolls, by wheel or by keyboard', { timeout: 60000 }, async () => {
  for (const by of ['nothing', 'wheel', 'keyboard']) {
    const h = await midAnswer(TYPING[1]);
    try {
      await pressHost(h);
      await moves(h)('fullscreen');
      await shownAs(h, 'fullscreen');
      const y = () => h.frame.evaluate(() => scrollY);
      const from = await y();
      if (by === 'wheel') {
        await h.tab.mouse.move(400, 400);
        await h.tab.mouse.wheel(0, -from);
      }
      if (by === 'keyboard') await h.tab.keyboard.press('PageUp');
      if (by !== 'nothing') await until(y, (px) => px === 0, `the page scrolled up by ${by}`);
      await h.tab.evaluate(() => (document.getElementById('f').style.height = '600px'));
      await until(() => h.frame.evaluate(() => innerHeight), (px) => px === 600, 'the panel made shorter');
      await frames(h.frame, 3);
      const f = await fieldNow(h.frame, TYPING[1].field);
      const said = `scrolled by ${by}: ${JSON.stringify({ from, y: await y(), ...f })}`;
      if (by === 'nothing') assert.ok(f.field[0] >= 0 && f.main[1] <= f.view, `the field and Check are in view: ${said}`);
      else assert.equal(await y(), 0, `the page is not pulled back to the field: ${said}`);
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  }
});

test('in the chat, once the frame fits a card that opened, the chat stays where the student scrolls it, whatever the frame does next', { timeout: 60000 }, async () => {
  // The page can't see a scroll of the chat made outside its frame. A browser zoomed out may round the frame's own view
  // to a pixel less than the page asked for: it fits all the same.
  for (const short of [0, 1]) {
    const h = await inChat({ screen: { width: 760, height: 700 }, width: 717, touch: false, cap: 2000, below: 900, slides: true });
    try {
      await h.tab.evaluate((px) => Object.assign(document.getElementById('f').style, { boxSizing: 'border-box', borderBottom: `${px}px solid transparent` }), short);
      await teach(h, 'quicksort');
      while ((await at(h.frame)) !== 'step-run') await tap(h, ['main']);
      assert.equal(await h.frame.evaluate(() => innerHeight), h.seen.sizes.at(-1) - short);
      await h.tab.evaluate(() => (window.__chat().scrollTop += 600));
      const scrolled = await h.tab.evaluate(() => window.__chat().scrollTop);
      await h.tab.evaluate(() => (document.getElementById('f').style.width = '640px'));
      await until(() => h.frame.evaluate(() => innerWidth), (w) => w === 640, 'a narrower chat');
      await settled(h);
      assert.equal(await h.tab.evaluate(() => window.__chat().scrollTop), scrolled, `with the frame ${short}px short`);
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  }
});

// Under a cap the page passes, the frame is as tall as the cap from one long card to the next: it has its size when the
// card opens, and what the chat does to it later has nothing to do with the card.
for (const [screen, width, cap] of [[{ width: 760, height: 700 }, 717, 500], [{ width: 760, height: 700 }, 717, 560], [PHONE, 390, 500], [PHONE, 390, 600]]) {
  test(`at ${width}px, once a card taller than a ${cap}px cap has opened after another, the chat stays where the student scrolls it as it gets narrower`, { timeout: 90000 }, async () => {
    const h = await inChat({ screen, width, touch: width < 600, cap, below: 2400, scroll: 'box' });
    try {
      await teach(h, 'balisong-y2k');
      while ((await at(h.frame)) !== 'step-move') await tap(h, ['main']);
      const tall = async () => ({ frame: await frameHeight(h), page: await h.frame.evaluate(() => document.documentElement.scrollHeight) });
      const chat = () => h.tab.evaluate(() => window.__chat().scrollTop);
      const chatTo = (y) => h.tab.evaluate((px) => (window.__chat().scrollTop = px), y);
      const wide = async (px) => {
        await h.tab.evaluate((w) => (document.getElementById('f').style.width = `${w}px`), px);
        await until(() => h.frame.evaluate(() => innerWidth), (w) => w === px, `the frame to be ${px}px wide`);
      };
      const pulled = [];
      // With the foot of the lesson on the screen, and with none of it.
      for (const [card, y] of [['step-how', 80 + cap], ['step-how', 1500], ['step-you-vs-pro', 80 + cap], ['step-you-vs-pro', 1500]]) {
        await chatTo(0);
        while ((await at(h.frame)) !== card) await goOn(h);
        const { frame, page } = await tall();
        assert.ok(frame === cap && page > cap, `${card} is past the cap: ${JSON.stringify({ frame, page })}`);
        assert.ok(wholly(h, await onScreen(h, `#${card} .cell-h`)), `${card} opens with its heading on the screen`);
        await chatTo(y);
        assert.equal(await chat(), y);
        await wide(width - 40);
        await frames(h.tab, 15); // the chat's own frames: a frame off the screen draws none
        if ((await chat()) !== y) pulled.push({ card, from: y, to: await chat() });
        // Wide again, and from the card before, whose page is past the cap too.
        await chatTo(0);
        await wide(width);
        await settled(h);
        await back(h.frame);
        await settled(h);
        assert.equal((await tall()).frame, cap);
      }
      assert.deepEqual(pulled, [], 'the chat moved');
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  });
}

// The chat fits the frame a moment after a card grows, and what the student is on comes into view again then. What they
// type in between is an answer, not a scroll.
for (const [screen, width] of [[PHONE, 390], [{ width: 760, height: 700 }, 717]]) {
  test(`inline at ${width}px, an answer typed right after Try one yourself, before the chat has fitted the frame, leaves its box and Check on the screen`, { timeout: 60000 }, async () => {
    const h = await inChat({ screen, width, touch: width < 600, below: 900 });
    try {
      await teach(h, 'quicksort');
      while ((await at(h.frame)) !== 'step-run') await tap(h, ['main']);
      const { selector } = await mark(h.frame, ['text:Try one yourself']);
      await reach(h, selector);
      const letGo = await hold(h);
      await pressOnly(h, selector);
      const field = h.frame.locator('.step[data-state="now"] .algo-practice input');
      await until(() => field.evaluate((f) => document.activeElement === f), Boolean, 'the box to have the keyboard');
      await h.tab.keyboard.type('14, 7');
      for (const key of ['ArrowUp', 'ArrowDown', 'Home', 'End']) await h.tab.keyboard.press(key); // the caret goes along
      await letGo();
      const s = await inSight(h, { field: '.algo-practice input', check: '.acts [data-primary]' });
      assert.deepEqual(s.out, [], JSON.stringify(s));
      assert.equal(await field.inputValue(), '14, 7');
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
    }
  });
}

test('under a cap, a key that scrolls, pressed as a card opens, leaves the page where it went once the chat has fitted the frame', { timeout: 60000 }, async () => {
  const h = await inChat({ screen: { width: 760, height: 900 }, width: 717, touch: false, cap: 600 });
  try {
    await teach(h, 'quicksort');
    await pressHere(h, (await mark(h.frame, ['main'])).selector);
    const head = () => h.frame.evaluate(() => Math.round(document.querySelector('#step-run .cell-h').getBoundingClientRect().bottom));
    for (const key of ['PageDown', 'End', 'Space', 'ArrowDown']) {
      // From a card shorter than the cap to one taller than it: the frame grows to the cap, and the page scrolls in it.
      assert.equal(await at(h.frame), 'step-idea');
      const letGo = await hold(h);
      await pressOnly(h, (await mark(h.frame, ['main'])).selector);
      await until(() => at(h.frame), (id) => id === 'step-run', 'the next card');
      await frames(h.frame, 3);
      assert.ok((await head()) > 0, `${key}: the card opens with its heading in view`);
      for (let n = 0; n < 20 && (await head()) > 0; n++) {
        // The browser slides a key's scroll: the next press is once it has ended.
        await h.frame.evaluate(() => {
          window.__ended = false;
          document.addEventListener('scrollend', () => (window.__ended = true), { once: true });
        });
        await h.tab.keyboard.press(key);
        await until(() => h.frame.evaluate(() => window.__ended), Boolean, `${key} to scroll the page`);
      }
      assert.ok((await head()) <= 0, `${key} scrolls the page past the heading, which ends at ${await head()}px`);
      await letGo();
      assert.equal(await frameHeight(h), 600);
      assert.ok((await head()) <= 0, `${key}: the page is not pulled back to the heading, which ends at ${await head()}px`);
      await back(h.frame);
      await settled(h);
    }
    assert.deepEqual(errors(h), []);
  } finally {
    await h.tab.close();
  }
});

test("a field left without a press, as when a phone's keyboard is put away, doesn't take the keyboard back as the frame changes size", { timeout: 60000 }, async () => {
  const h = await inChat({ below: 900, scroll: 'box' });
  try {
    await teach(h, 'balisong-y2k');
    await walkTo(h, 'step-how');
    for (let i = 0; i < 4; i++) await tap(h, ['main']);
    await h.frame.locator('.try-it input').fill('7');
    await moves(h)('fullscreen');
    await shownAs(h, 'fullscreen');
    const focused = () => h.frame.evaluate(() => document.activeElement.matches('.try-it input'));
    assert.ok(await focused(), 'the field has the keyboard in full screen');
    await h.frame.evaluate(() => document.activeElement.blur());
    await h.tab.evaluate(() => (document.getElementById('f').style.height = '700px'));
    await until(() => h.frame.evaluate(() => innerHeight), (px) => px === 700, 'the frame resized');
    await frames(h.frame);
    assert.ok(!(await focused()), 'the field is left as it is');
    assert.deepEqual(errors(h), []);
  } finally {
    await h.tab.close();
  }
});

// The way back: the chat is scrolled as it was, and the frame is as tall as the page again, so a field typed in, in full
// screen, is anywhere down the chat. The page's own button brings the student to the field they pressed it from. Claude
// also puts a view back by itself, to show another in its place: a student who is typing in the lesson goes on typing.
// One who pressed something in the chat, the host's own button or Claude's message box, has the chat stay as it is.
for (const [how, { width, by, ...options }] of [
  ["by the page's button on a phone, keeps the field being typed in on the screen, with the keyboard", { width: 390, by: 'page', cap: 2000 }],
  ["by the page's button at 717px, where the host slides the frame, keeps the field being typed in on the screen, with the keyboard", { width: 717, by: 'page', slides: true }],
  ['which the host does by itself, keeps the field being typed in on the screen, with the keyboard', { width: 717, by: 'itself', cap: 2000 }],
  ["by the host's own button, leaves the chat where it is and the keyboard in it", { width: 717, by: 'host', cap: 2000 }],
]) {
  test(`going back to the chat in the middle of an answer, ${how}`, { timeout: 90000 }, async () => {
    for (const c of TYPING) {
      const h = await inChat({ screen: width < 600 ? PHONE : { width: 760, height: 800 }, width, touch: width < 600, below: 900, scroll: 'box', ...options });
      try {
        await teach(h, c.name);
        await walkTo(h, c.to);
        const chat = await h.tab.evaluate(() => window.__chat().scrollTop);
        const move = moves(h, { late: by === 'host' });
        await move('fullscreen');
        await shownAs(h, 'fullscreen');
        await c.open(h.frame);
        await h.frame.locator(`.step[data-state="now"] ${c.field}`).fill(c.typed);
        if (by === 'host') await pressHost(h);
        if (by !== 'page') await move('inline');
        else {
          // At 717px the button is beside the title, at the top of the page.
          if (width >= 600) await h.frame.evaluate(() => scrollTo(0, 0));
          await pressOnly(h, '#full-btn');
        }
        await shownAs(h, 'inline');
        await h.tab.keyboard.type('0');
        const s = { ...(await inSight(h, { field: c.field, main: '.acts [data-primary]' })), ...(await fieldNow(h.frame, c.field)), chat: await h.tab.evaluate(() => window.__chat().scrollTop) };
        const said = `${c.name}: ${JSON.stringify(s)}`;
        if (by === 'host') {
          assert.equal(s.chat, chat, `the chat has not moved: ${said}`);
          assert.equal(s.value, c.typed, `the keyboard is in the chat: ${said}`);
        } else {
          assert.deepEqual(s.out, [], said);
          assert.equal(s.value, `${c.typed}0`, `the field has the keyboard: ${said}`);
        }
        assert.deepEqual(errors(h), []);
      } finally {
        await h.tab.close();
      }
    }
  });
}

// Claude's docs have the frame move before the page is told. A host may answer the page's request before that, or move the
// frame last. In each, what was being typed comes into view, and that is the end of it: the frame may have its size from
// the start, as it does under a cap the page passes, and a later change has nothing to do with the way back.
for (const [how, goBack] of [
  ['where the host moves the frame and then says so', async (h) => {
    moves(h, { late: true });
    await pressOnly(h, '#full-btn');
  }],
  ["where the host answers the page's request, then moves the frame and then says so", async (h) => {
    const move = moves(h, { late: true });
    h.bridge.onrequestdisplaymode = async ({ mode }) => ({ mode });
    await pressOnly(h, '#full-btn');
    await heard(h, 'inline');
    await move('inline');
  }],
  ['where the host says so and then moves the frame', async (h) => {
    moves(h);
    const letGo = await hold(h);
    await pressOnly(h, '#full-btn');
    await heard(h, 'inline');
    await letGo();
  }],
]) {
  test(`going back to the chat by the page's button, ${how}, brings what was being typed onto the screen, and the chat then stays where the student scrolls it as it gets narrower`, { timeout: 90000 }, async () => {
    // A run taller than the cap, and a question that is shorter than the screen.
    for (const [screen, width] of [[{ width: 760, height: 800 }, 717], [PHONE, 390]]) {
      for (const [card, cap, field, open] of [[TYPING[0].to, 600, TYPING[0].field, TYPING[0].open], ['step-practice', 2000, 'input.answer', null]]) {
        const h = await inChat({ screen, width, touch: width < 600, cap, above: 700, below: 2400, scroll: 'box' });
        try {
          await teach(h, 'quicksort');
          while ((await at(h.frame)) !== card) await tap(h, ['skip', 'next', 'main', 'onward']);
          await open?.(h.frame);
          await settled(h);
          await moves(h)('fullscreen');
          await shownAs(h, 'fullscreen');
          const chatTo = (y) => h.tab.evaluate((px) => (window.__chat().scrollTop = px), y);
          await chatTo(0); // the lesson's place in the chat is at the foot of the screen
          await h.frame.locator(`.step[data-state="now"] ${field}`).fill('14, 7');
          await h.frame.evaluate(() => scrollTo(0, 0));
          await goBack(h);
          await shownAs(h, 'inline');
          await h.tab.keyboard.type('0');
          const s = await inSight(h, { field, main: '.acts [data-primary]' });
          const said = `${card} at ${width}px: ${JSON.stringify(s)}`;
          assert.deepEqual(s.out, [], said);
          assert.equal(await h.frame.locator(`.step[data-state="now"] ${field}`).inputValue(), '14, 70', said);
          // On in the chat, past the lesson.
          await chatTo(2000);
          await h.tab.evaluate((w) => (document.getElementById('f').style.width = `${w}px`), width - 40);
          await until(() => h.frame.evaluate(() => innerWidth), (w) => w === width - 40, 'a narrower chat');
          await frames(h.tab, 15); // the chat's own frames: a frame off the screen draws none
          assert.equal(await h.tab.evaluate(() => window.__chat().scrollTop), 2000, `the chat stays: ${said}`);
          assert.deepEqual(errors(h), []);
        } finally {
          await h.tab.close();
        }
      }
    }
  });
}

// The recap's box is a long way above the card's buttons, so in a frame the chat caps it comes back into view from below,
// to rest at the top.
test("going back to the chat on a phone, under a cap the page passes, by the page's button, leaves what was being typed in the recap in view", { timeout: 90000 }, async () => {
  for (const cap of [500, 600, 700]) {
    const h = await inChat({ cap, below: 900, scroll: 'box' });
    try {
      await teach(h, 'quicksort');
      while ((await at(h.frame)) !== 'step-recap') await tap(h, ['skip', 'next', 'main', 'onward']);
      await moves(h)('fullscreen');
      await shownAs(h, 'fullscreen');
      await h.frame.locator('#explain-text').fill('The pivot goes to its place');
      await pressOnly(h, '#full-btn');
      await shownAs(h, 'inline');
      await h.tab.keyboard.type('.');
      assert.equal(await h.frame.locator('#explain-text').inputValue(), 'The pivot goes to its place.');
      const s = await inSight(h, { field: '#explain-text' });
      assert.deepEqual(s.out, [], `under a ${cap}px cap: ${JSON.stringify(s)}`);
      if (cap === 600) await snap(h, 'fix-frame-recap');
      assert.deepEqual(errors(h), []);
    } finally {
      await h.tab.close();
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
    // Missed twice: the hint, then the worked solution in its place, make the step taller than the cap.
    for (const [said, help] of [['3', 'Need a hint?'], ['4', 'Show solution']]) {
      await frame.locator('.step[data-state="now"] input.answer').fill(said);
      await main().click();
      await frame.locator('.step[data-state="now"] .acts .sec').getByRole('button', { name: help, exact: true }).click();
    }
    assert.deepEqual(await frame.locator('.step[data-state="now"] .band-h').allTextContents(), ['Not quite', 'Worked solution']);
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
    assert.deepEqual(await named('#full-btn'), { name: 'Expand', title: 'Expand' });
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
    await h.frame.locator('#full-btn').click();
    await until(() => h.seen.modes, (m) => m.length === 1, 'the request');
    await saidUnder(h, '#full-btn', 'from the opening card');
    if (SHOTS) await h.tab.locator('#f').screenshot({ path: join(SHOTS, 'fix-frame-refused.png') });
    // Granted, the line goes; turned down on the way back, it shows again.
    h.bridge.onrequestdisplaymode = grants;
    await h.frame.locator('#full-btn').click();
    await until(() => h.frame.evaluate(() => document.documentElement.dataset.display), (d) => d === 'fullscreen', 'full screen');
    assert.ok(await gone(h), 'no line once the view moved');
    turnsDown(h, 'fullscreen');
    await h.frame.locator('#full-btn').click();
    await until(() => h.seen.modes, (m) => m.length === 3, 'the request to go back');
    await saidUnder(h, '#full-btn', 'from full screen');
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
    // In the head, on the opening card and on a step.
    for (const [button, row, step] of [['#full-btn', '#head', 'step-goal'], ['#full-btn', '#head', 'step-idea']]) {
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

test('The whole lesson, turned down, says so under the choice, and goes with the next step', { timeout: 60000 }, async () => {
  const h = await inChat({ screen: { width: 760, height: 900 }, width: 717, touch: false, context: { containerDimensions: { maxHeight: 600 } } });
  try {
    await teach(h, 'quicksort');
    await h.frame.locator('.step[data-state="now"] .acts [data-primary]').click();
    turnsDown(h, 'inline');
    await h.frame.locator('#settings-btn').click();
    await h.frame.locator('label.seg', { hasText: 'Whole lesson' }).click();
    await until(() => h.seen.modes, (m) => m.length === 1, 'the request');
    // The choice goes back to one step at a time, and the line is still there once it has.
    await until(() => h.frame.evaluate(() => document.querySelector('input[name="view"]:checked').value), (v) => v === 'steps', 'the choice undone');
    await settled(h);
    const said = await saidUnder(h, '#show-row .seg:has([value="whole"])', 'from the settings');
    const next = await onScreen(h, '#settings fieldset:not(#show-row, [hidden]) .seg');
    assert.ok(next.top >= said.bottom, `the line is above the next row of the settings: ${JSON.stringify({ said, next })}`);
    if (SHOTS) await h.tab.locator('#f').screenshot({ path: join(SHOTS, 'fix-frame-refused-whole.png') });
    await h.frame.locator('#settings-done').click();
    await h.frame.locator('.step[data-state="now"] .acts [data-primary]').click();
    assert.equal(await at(h.frame), 'step-run');
    await h.frame.locator('#settings-btn').click();
    assert.ok(await gone(h), 'the line goes with the step');
    // In full screen the lesson shows whole without asking the host: a line about an earlier request goes with the choice.
    h.setContext({ displayMode: 'fullscreen' });
    await until(() => h.frame.evaluate(() => document.documentElement.dataset.display), (d) => d === 'fullscreen', 'full screen');
    turnsDown(h, 'fullscreen');
    await h.frame.locator('#full-btn').click();
    await until(() => h.seen.modes, (m) => m.length === 2, 'the request to go back');
    await saidUnder(h, '#full-btn', 'from full screen');
    await h.frame.locator('label.seg', { hasText: 'Whole lesson' }).click();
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

// The settings open in the card's place under the head, which sticks: the line in the head moves them down once, as it is
// drawn, and a second time would report a ResizeObserver loop.
test('in full screen on a low phone screen, a request turned down with the settings open keeps them just under the head, line and all, with Done in view, and gives the room back as the line goes', { timeout: 60000 }, async () => {
  const h = await fullScreen({ screen: { width: 390, height: 480 } });
  try {
    await teach(h, 'quicksort');
    await tap(h, ['main']);
    turnsDown(h, 'fullscreen');
    await h.frame.evaluate(() => {
      addEventListener('error', (e) => console.error(e.message));
      scrollTo(0, 100); // down the card, where the head sticks to the top
    });
    await pressHere(h, '#settings-btn');
    const under = async (what) => {
      const [head, box, done] = [await onScreen(h, '#head'), await onScreen(h, '#settings'), await onScreen(h, '#settings-done')];
      assert.ok(Math.abs(box.top - head.bottom - 16) <= 1 && done.bottom <= 480, `${what}: ${JSON.stringify({ head, box, done })}`);
      return box.top;
    };
    const was = await under('the settings, just under the head');
    await pressHere(h, '#full-btn');
    await until(() => h.seen.modes, (m) => m.length === 1, 'the request');
    await saidUnder(h, '#full-btn', 'in the head');
    await settled(h);
    assert.ok((await under('with the line in the head')) > was + 10, 'the line pushes them down');
    // The next step puts the line away.
    await goOn(h);
    assert.equal(await at(h.frame), 'step-run');
    assert.ok(await gone(h), 'the line goes with the step');
    await h.frame.evaluate(() => scrollTo(0, 100));
    await settled(h);
    await pressHere(h, '#settings-btn');
    assert.equal(await under('and once it is gone'), was);
    assert.deepEqual(errors(h), []);
  } finally {
    await h.tab.close();
  }
});

// Esc goes back to the chat too, from anywhere down the page, where the button can be far out of sight.
test('Esc turned down says so by the button where it is in sight; further down the whole lesson it says so in sight there, and the page and the keyboard stay where they were', { timeout: 60000 }, async () => {
  const h = await fullScreen({ screen: { width: 1200, height: 800 }, touch: false });
  try {
    turnsDown(h, 'fullscreen');
    await teach(h, 'quicksort', { lesson: { ...results.quicksort.result.structuredContent.lesson, pace: 'page' } });
    const place = () => h.frame.evaluate(() => ({ scrolled: scrollY, keyboard: document.activeElement.closest('.step')?.id ?? 'none' }));
    await h.frame.locator('#chips .chip').nth(1).click();
    await h.frame.evaluate(() => scrollTo(0, 0));
    await settled(h); // seen after Esc, the scroll could change the step before the host answers, and no line would show
    await h.tab.keyboard.press('Escape');
    await until(() => h.seen.modes, (m) => m.length === 1, 'the request');
    await saidUnder(h, '#full-btn', 'at the top of the page');

    // An answer picked in step 3's question, down the page.
    await h.frame.locator('#chips .chip').nth(3).click();
    assert.ok(await gone(h), 'the line goes with a step picked in the outline');
    await h.frame.locator('#step-check .opt').first().click();
    const was = await place();
    assert.ok(was.scrolled > 800 && was.keyboard === 'step-check', `down the page: ${JSON.stringify(was)}`);
    await h.tab.keyboard.press('Escape');
    await until(() => h.seen.modes, (m) => m.length === 2, 'the request');
    const said = await until(() => line(h), (l) => l.seen, 'the line in sight');
    assert.equal(said.text, TURNED_DOWN);
    assert.deepEqual(await place(), was, 'the page and the keyboard stay');
    if (SHOTS) await h.tab.locator('#f').screenshot({ path: join(SHOTS, 'fix-frame-refused-esc.png') });
    // It goes as they read on to another card, and the way back is by the button as before.
    await h.tab.mouse.move(800, 400);
    await h.tab.mouse.wheel(0, 700);
    await until(() => gone(h), Boolean, 'the line to go with the step');
    assert.deepEqual(errors(h), []);
  } finally {
    await h.tab.close();
  }
});

// Under 600px the head sticks to the top of the view, and its button can be pressed from anywhere in a card; in the chat,
// where the head goes with the page, from the card's top.
const STUCK = [
  { where: 'in a 420px side panel', shot: 'fix-frame-refused-panel', shown: 'fullscreen', start: () => fullScreen({ screen: { width: 420, height: 800 }, touch: false }) },
  { where: "in full screen on a phone, under Claude's header and message box", shot: 'fix-frame-refused-phone', shown: 'fullscreen', start: () => fullScreen({ insets: CLAUDE_BARS }) },
  { where: 'in a chat on a phone that caps the view', shown: 'inline', start: () => inChat({ context: { containerDimensions: { maxHeight: 600 } } }) },
];
for (const { where, shot, shown, start } of STUCK) {
  test(`${where}, a request turned down from the head${shown === 'inline' ? '' : ' with the card scrolled to its foot'} says so under the button, and the next card opens clear of the head`, { timeout: 60000 }, async () => {
    const h = await start();
    try {
      await teach(h, 'quicksort');
      while ((await at(h.frame)) !== 'step-run') await tap(h, ['main']);
      if (h.full) await h.frame.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await settled(h);
      turnsDown(h, shown);
      // The card's own words, and not its foot, which may stick to the view's end.
      const parts = async () => ({ button: await onScreen(h, '#full-btn'), head: await onScreen(h, '#head'), words: await onScreen(h, '.step[data-state="now"] .algo') });
      const before = await parts();
      await pressHere(h, '#full-btn');
      await until(() => h.seen.modes, (m) => m.length === 1, 'the request');
      await saidUnder(h, '#full-btn', where);
      if (shot) await snap(h, shot);
      // The button stays under the finger, and the card moves down as the head grows, or the line comes under it in the
      // chat: what was just under it still is.
      const after = await parts();
      const grown = h.full ? after.head.bottom - before.head.bottom : (await line(h)).bottom - after.head.bottom;
      assert.equal(after.button.top, before.button.top, 'the button has not moved');
      assert.ok(grown > 10 && Math.abs(after.words.top - before.words.top - grown) <= 1, `the card moves as far as the line takes: ${JSON.stringify({ before, after, grown })}`);
      // Pressed again and turned down again, it says so again, and nothing moves.
      for (let k = 2; k <= 3; k++) {
        await h.frame.evaluate(() => (document.getElementById('announce').textContent = ''));
        await pressHere(h, '#full-btn');
        await until(() => h.seen.modes, (m) => m.length === k, 'the request again');
        await until(() => h.frame.locator('#announce').textContent(), (t) => t === TURNED_DOWN, 'the line said again');
        await saidUnder(h, '#full-btn', `${where}, again`);
        assert.deepEqual(await parts(), after, 'nothing has moved');
      }
      // On to the next card: the line goes, and the card opens clear of the head.
      await goOn(h);
      assert.equal(await at(h.frame), 'step-check');
      assert.ok(await gone(h), 'the line goes with the step');
      const [bar, head] = [await onScreen(h, '#head'), await onScreen(h, '.step[data-state="now"] .cell-h')];
      assert.ok(wholly(h, head, bar.bottom, h.screen.height - (h.insets?.bottom ?? 0)), `the next card's heading is clear of the head: ${JSON.stringify({ bar, head })}`);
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
    await walkTo(h, 'step-how');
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
    await under('with the line in the head');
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
    await onward(h.frame);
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
    await card.locator('.opt').nth(results.quicksort.args.lesson.blocks.find((b) => b.id === 'check').questions[0].answer).click();
    await checkAs(h.frame, 'Not sure');
    await card.locator('.explain').fill('Each pass sets aside only the biggest, so it is 7 + 6 + 5 + 4 + 3 + 2 + 1.');
    await tap(h, ['main']);
    await tap(h, ['text:Ask Claude to check it']);
    await until(() => h.frame.locator('#tutor-back').isVisible(), Boolean, 'the way back to the chat');
    turnsDown(h, 'fullscreen');
    await thumb(h, '#tutor-back');
    await until(() => h.seen.modes, (m) => m.length === 1, 'the request');
    await saidUnder(h, '#tutor-back', 'from under the message');
    await snap(h, 'fix-frame-refused-asked');
    // Sent again: what the box says is about this message.
    await tap(h, ['text:Ask Claude to check it']);
    await until(() => h.seen.messages, (m) => m.length === 2, 'the second message');
    await until(() => h.frame.locator('#tutor-back').isVisible(), Boolean, 'the way back again');
    assert.ok(await gone(h), 'the line about the last request is gone');
    assert.deepEqual(errors(h), []);
  } finally {
    await h.tab.close();
  }
});

test('a request turned down on a review card leaves the lesson working: its row in the recap opens the card afresh, and a lesson that comes again opens', { timeout: 90000 }, async () => {
  const h = await fullScreen({ insets: CLAUDE_BARS });
  try {
    await teach(h, 'quicksort');
    while (!/-review$/.test(await at(h.frame))) await tap(h, ['skip', 'main', 'onward']);
    const review = await at(h.frame);
    await h.frame.locator('#ask-btn').click();
    await h.frame.locator('.step[data-state="now"] .ask-list button').first().click();
    await until(() => h.frame.locator('#tutor-back').isVisible(), Boolean, 'the way back to the chat');
    turnsDown(h, 'fullscreen');
    await pressHere(h, '#tutor-back');
    await until(() => h.seen.modes, (m) => m.length === 1, 'the request');
    await saidUnder(h, '#tutor-back', 'on the review card');
    while ((await at(h.frame)) !== 'step-recap') await tap(h, ['skip', 'next', 'main', 'onward']);
    // Its row puts a fresh card in the old one's place.
    await tap(h, ['again']);
    assert.equal(await at(h.frame), review);
    const [bar, head] = [await onScreen(h, '#head'), await onScreen(h, '.step[data-state="now"] .cell-h')];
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
    await h.frame.locator('#ask-btn').click();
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
    await side.frame.locator('#ask-btn').click();
    await side.frame.locator('.step[data-state="now"] .ask-list button').first().click();
    await until(() => side.frame.locator('#tutor-note').textContent(), (t) => /^Check the chat/.test(t), 'the note');
    assert.ok(await side.frame.locator('#tutor').getByRole('button', { name: 'Back to the chat' }).isHidden());
  } finally {
    await side.tab.close();
  }
});
