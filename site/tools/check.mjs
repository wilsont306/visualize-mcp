// Checks the website in a real browser, the way its visitors use it: node site/tools/check.mjs
// Each check gets a fresh page, and also fails on a page error, a missing file or a request to anywhere else.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { ALGORITHMS, trace } from '../../src/engines/algorithms.js';
import { chromium, serve, SITE } from './serve.mjs';

const ADDRESS = 'https://learn-mcp.pages.dev/';
const FILE = 'https://github.com/wilsont306/visualize-mcp/releases/latest/download/visualize-mcp.mcpb';
const NODE = 'Needs Node 20.6 or newer.', TERMINAL = `${NODE} In a terminal, the lesson opens as a page in your browser, not in the chat.`;

// Every way to install: its tab, the exact text its copy button gives (on Windows, where that differs), the address its
// button opens, and what it has to say. The commands were tried; change one here only with the page, and try it again.
const WAYS = {
  agent: { tab: 'Your agent', copies: 'Add the "learn" MCP server for me. It runs with: npx -y visualize-mcp', says: NODE },
  desktop: { tab: 'Claude Desktop', opens: FILE, says: 'Double-click the file and confirm.' },
  web: { tab: 'Claude web', copies: 'https://learn-mcp.wilstang306.workers.dev/mcp', says: 'Settings → Connectors → Add custom connector, then paste it. Works on phones too.' },
  code: {
    tab: 'Claude Code',
    copies: 'claude mcp add --scope user --transport stdio learn -- npx -y visualize-mcp',
    windows: 'claude mcp add --scope user --transport stdio learn "--" npx -y visualize-mcp',
    says: TERMINAL,
  },
  codex: { tab: 'Codex', copies: 'codex mcp add learn -- npx -y visualize-mcp', says: TERMINAL },
  gemini: { tab: 'Gemini CLI', copies: 'gemini mcp add --scope user learn npx -- -y visualize-mcp', says: TERMINAL },
  cursor: { tab: 'Cursor', opens: 'cursor://anysphere.cursor-deeplink/mcp/install?name=learn&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyIteSIsInZpc3VhbGl6ZS1tY3AiXX0=', says: NODE },
  vscode: {
    tab: 'VS Code',
    opens: 'vscode:mcp/install?%7B%22name%22%3A%22learn%22%2C%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22visualize-mcp%22%5D%7D',
    copies: `code --add-mcp '{"name":"learn","command":"npx","args":["-y","visualize-mcp"]}'`,
    windows: String.raw`code --add-mcp '{\"name\":\"learn\",\"command\":\"npx\",\"args\":[\"-y\",\"visualize-mcp\"]}'`,
    says: NODE,
  },
};
const OLD_LINKS = { 'install-oneclick': 'desktop', 'install-npx': 'desktop', 'install-code': 'code', 'install-hosted': 'web' };
const PROMPTS = ['Teach me how tides work', 'Teach me Python lists', 'Teach me quicksort', 'Teach me how a bill becomes law', 'Teach me a balisong rollover'];

// Moments of each demo at which everything in it stands still, its last frame among them.
const MOMENTS = {
  show: [1500, 4700, 7150, 11500, 12800, 15700, 17600],
  reads: [8000],
  tides: [1500, 4000, 12000],
  sorts: [500, 18000],
  moves: [500, 15200],
  returns: [7200],
  runs: [2500, 8800],
};

const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36';
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

const site = await serve(), browser = await chromium.launch();
after(async () => {
  await browser.close();
  site.close();
});

function check(name, { path = '', before, ...options }, run) {
  test(name, async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'], ...options });
    context.setDefaultTimeout(4000);
    if (before) await context.addInitScript(before);
    const page = await context.newPage(), trouble = [];
    page.on('pageerror', (error) => trouble.push(error.message));
    page.on('console', (message) => { if (['error', 'warning'].includes(message.type())) trouble.push(message.text()); });
    page.on('response', (response) => { if (response.status() >= 400) trouble.push(`${response.status()} for ${response.url()}`); });
    page.on('request', (request) => { if (!request.url().startsWith(site.address)) trouble.push(`a request to ${request.url()}`); });
    let failed;
    try {
      await page.goto(site.address + path);
      await run(page);
    } catch (error) {
      failed = error;
    }
    await context.close();
    assert.deepEqual(trouble, []); // first, since it is often why the rest failed
    if (failed) throw failed;
  });
}

const ways = (page) => page.locator('.way:visible').evaluateAll((open) => open.map((way) => way.id.slice('install-'.length)));
const opened = (page, way) => page.waitForFunction((id) => [...document.querySelectorAll('.way')].every((each) => each.checkVisibility() === (each.id === id)), `install-${way}`);
const drawn = (page) => page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
const demosReady = (page) => page.waitForFunction(() => !document.querySelector('.deck[hidden], [data-pause][hidden]'));

// Presses a copy button and gives what a paste would then give.
async function copy(page, button) {
  await page.evaluate(() => navigator.clipboard.writeText(' '));
  await button.click();
  return (await page.waitForFunction(() => navigator.clipboard.readText().then((text) => text !== ' ' && text))).jsonValue();
}

// Stops each demo that is named at a moment.
const stopAt = (page, moments) => page.evaluate((times) => {
  for (const animation of document.getAnimations()) {
    const demo = animation.effect.target.closest('[data-demo]')?.dataset.demo;
    if (!(demo in times)) continue;
    animation.pause();
    animation.currentTime = times[demo];
  }
}, moments);

// ---------- Install ----------

for (const [system, options] of [['Mac or Linux', {}], ['Windows', { userAgent: WINDOWS }]]) {
  check(`every tab shows its way and copies its exact text, on ${system}`, options, async (page) => {
    assert.equal(await page.getByRole('tab').count(), Object.keys(WAYS).length);
    for (const [way, { tab, copies, windows = copies, opens, says }] of Object.entries(WAYS)) {
      const text = system === 'Windows' ? windows : copies, pill = page.locator('.pill'), panel = page.getByRole('tabpanel', { name: tab, exact: true });
      await page.getByRole('tab', { name: tab, exact: true }).click();
      assert.deepEqual(await ways(page), [way]);
      assert.deepEqual(await page.locator('[role=tab][aria-selected=true]').allInnerTexts(), [tab]);
      assert.equal(new URL(page.url()).hash, `#install-${way}`);
      assert.ok((await panel.innerText()).includes(says), `${tab} does not say: ${says}`);
      if (opens) assert.equal(await panel.locator('.btn:visible').getAttribute('href'), opens);
      if (text) assert.equal(await copy(page, panel.locator('.copy:visible')), text);

      // The picker at the top offers the same.
      assert.equal(await page.locator('#tool option:checked').innerText(), tab);
      if (text) assert.equal(await copy(page, pill.locator('.copy:visible')), text);
      else assert.equal(await pill.locator('a:visible').getAttribute('href'), opens);
    }
  });
}

check('the picker at the top picks the tab', {}, async (page) => {
  for (const way of Object.keys(WAYS)) {
    await page.locator('#tool').selectOption(way);
    assert.deepEqual(await ways(page), [way]);
  }
});

check('the system switch changes the command everywhere', { path: '#install-code' }, async (page) => {
  for (const [name, text] of [['Windows', 'windows'], ['Mac or Linux', 'copies']]) {
    await page.getByRole('tab', { name: 'Claude Code' }).click();
    await page.getByRole('button', { name }).click();
    for (const way of ['code', 'vscode']) {
      await page.locator(`#tab-${way}`).click();
      assert.equal(await page.locator('.open .open code').textContent(), WAYS[way][text]);
      assert.equal(await page.locator('#pill-code').textContent(), WAYS[way][text]);
      assert.equal(await page.locator('.open [data-pick-system][aria-pressed=true]').innerText(), name);
    }
  }
});

// A link to a way shows its tab, with the heading and the way itself on the screen.
async function arrived(page, way) {
  await opened(page, way);
  await page.waitForFunction((id) => {
    const heading = document.querySelector('#install-t').getBoundingClientRect(), box = document.querySelector(`#${id} .box`).getBoundingClientRect();
    return heading.top > 61 && box.top > heading.bottom && box.bottom < innerHeight;
  }, `install-${way}`);
}

for (const [screen, options] of [['computer', {}], ['phone', PHONE]]) {
  for (const [hash, way] of Object.entries(OLD_LINKS)) {
    check(`the old link #${hash} opens ${WAYS[way].tab} on a ${screen}`, { path: `#${hash}`, ...options }, (page) => arrived(page, way));
  }
  check(`a link followed on the page opens its tab on a ${screen}`, options, async (page) => {
    for (const [hash, way] of [...Object.entries(OLD_LINKS), ...Object.keys(WAYS).map((way) => [`install-${way}`, way])]) {
      await page.evaluate((to) => {
        scrollTo(0, 0);
        location.hash = to;
      }, hash);
      await arrived(page, way);
    }
  });
}

check('the tabs work from the keyboard', {}, async (page) => {
  const focused = () => page.evaluate(() => document.activeElement.id);
  await page.locator('#tab-code').focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  assert.equal(await focused(), 'tab-code', 'one stop for all the tabs: the open one');
  const ids = Object.keys(WAYS), moves = [['ArrowRight', 'codex'], ['ArrowLeft', 'code'], ['ArrowDown', 'codex'], ['ArrowUp', 'code'], ['End', ids.at(-1)], ['ArrowRight', ids[0]], ['ArrowLeft', ids.at(-1)], ['Home', ids[0]]];
  for (const [key, way] of moves) {
    await page.keyboard.press(key);
    assert.equal(await focused(), `tab-${way}`, key);
    assert.deepEqual(await ways(page), [way], key);
  }
  const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outline);
  assert.match(ring, /solid 2px/, 'the focused tab has a ring');
  await page.keyboard.press('Tab');
  assert.ok(await page.evaluate(() => document.querySelector('.way.open').contains(document.activeElement)), 'Tab goes on into the open way');
});

check('the keyboard shows where it is on every link and button', {}, async (page) => {
  const seen = new Set();
  for (;;) {
    await page.keyboard.press('Tab');
    const at = await page.evaluate(() => {
      const el = document.activeElement;
      if (el === document.body) return null;
      const all = [...document.querySelectorAll('*')], { outlineStyle, outlineWidth } = getComputedStyle(el);
      return { index: all.indexOf(el), what: el.outerHTML.slice(0, 90), ring: `${outlineStyle} ${outlineWidth}` };
    });
    if (!at || seen.has(at.index)) break;
    seen.add(at.index);
    assert.equal(at.ring, 'solid 2px', at.what);
  }
  assert.ok(seen.size > 25, `the keyboard only got to ${seen.size} of them`);
});

// ---------- Copying ----------

check('each topic copies its prompt', {}, async (page) => {
  const buttons = page.locator('.topics .copy');
  assert.equal(await buttons.count(), PROMPTS.length);
  for (const [i, prompt] of PROMPTS.entries()) {
    const button = buttons.nth(i);
    assert.equal(await copy(page, button), prompt);
    assert.equal(await button.innerText(), 'Copied');
    assert.equal(await button.getAttribute('aria-label'), `Copy prompt: ${prompt}`);
  }
  await page.waitForFunction(() => document.querySelector('[role=status]').textContent === 'Copied');
  await buttons.last().getByText('Copy prompt').waitFor(); // the button goes back to saying what it does
});

check('copying works where the clipboard is not offered', {
  before: () => {
    window.paste = navigator.clipboard.readText.bind(navigator.clipboard);
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
  },
}, async (page) => {
  await page.locator('.pill .copy').click();
  await page.locator('.pill .copied').waitFor();
  assert.equal(await page.evaluate(() => window.paste()), WAYS.code.copies);
});

// ---------- Sizes ----------

// What does not fit in the demos: words, marks and buttons that stick out of a box around them, whether it cuts them off or
// can only be seen; words that take two lines where there is room for one; and what lies on other words or on a button.
function misfits() {
  const found = [], seen = (el) => el.checkVisibility({ checkOpacity: true });
  const apart = (a, b) => a.right < b.left + 2 || b.right < a.left + 2 || a.bottom < b.top + 2 || b.bottom < a.top + 2;
  for (const demo of document.querySelectorAll('[data-demo]')) {
    const stage = demo.querySelector('[data-stage]'), last = demo.closest('.card') ?? demo, taken = [];
    const say = (words, what) => found.push(`${demo.dataset.demo}: “${words}” ${what}`);
    const inside = (words, el, at, onlySideways) => {
      for (let box = el; box !== last.parentElement; box = box.parentElement) {
        const edge = box.getBoundingClientRect(), { overflow, backgroundColor, borderLeftStyle, borderRightStyle } = getComputedStyle(box);
        if (at.left >= edge.left - 1 && at.right <= edge.right + 1 && (onlySideways || (at.top >= edge.top - 1 && at.bottom <= edge.bottom + 1))) continue;
        const cuts = overflow !== 'visible', drawn = backgroundColor !== 'rgba(0, 0, 0, 0)' || (borderLeftStyle !== 'none' && borderRightStyle !== 'none');
        if (seen(el) ? cuts || drawn : cuts && box !== last) say(words, `sticks out of ${box.className || box.localName}`); // what waits to come in may be off to the side
      }
    };
    const alone = (words, node, at) => {
      for (const other of taken) if (other.words !== words && !other.node.contains(node) && !apart(at, other.at)) say(words, `lies on “${other.words}”`);
    };
    for (const button of demo.querySelectorAll('[data-pause], .foot, .press, .field, .how-sure, .l-ask')) {
      if (!seen(button)) continue;
      const words = button.dataset.part ?? button.className, at = button.getBoundingClientRect(), place = button.parentElement.getBoundingClientRect();
      if (place.width && at.width > place.width + 1) say(words, 'is wider than its place'); // no width: a parent that has no box
      inside(words, button.parentElement, at);
      taken.push({ words, node: button, at });
    }
    for (const mark of stage.querySelectorAll('.mark, .track i')) {
      if (!seen(mark)) continue;
      const words = `a mark in ${mark.closest('[class]:not(.mark)').className}`, at = mark.getBoundingClientRect();
      inside(words, mark.parentElement, at);
      alone(words, mark, at);
    }
    const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode, words = node.data.trim(), parent = node.parentElement, strip = parent.closest('.strip'), range = document.createRange();
      if (!words) continue;
      range.selectNodeContents(node);
      const lines = [...range.getClientRects()];
      if (strip && lines.length > 1) say(words, 'takes two lines');
      for (const at of lines) {
        inside(words, parent, at, strip);
        const passed = strip && apart(at, strip.getBoundingClientRect()); // a strip's other lines are out of sight
        if (passed || parent.closest('.bars') || !seen(parent)) continue;
        alone(words, node, at);
        taken.push({ words, node, at });
      }
    }
  }
  return found;
}

// How wide the page gets while the demos play a whole round.
const widest = (page) => page.evaluate(() => {
  const animations = document.getAnimations();
  let most = 0;
  for (let at = 0; at < 20000; at += 250) {
    for (const animation of animations) animation.currentTime = at;
    most = Math.max(most, document.documentElement.scrollWidth);
  }
  return most;
});

async function demosFit(page, width) {
  for (let i = 0; i < Math.max(...Object.values(MOMENTS).map((moments) => moments.length)); i++) {
    const moments = Object.fromEntries(Object.entries(MOMENTS).map(([demo, times]) => [demo, times[Math.min(i, times.length - 1)]]));
    await stopAt(page, moments);
    assert.deepEqual(await page.evaluate(misfits), [], `at ${width}, ${moments.show} ms into the show`);
  }
  assert.equal(await widest(page), width, 'as wide as the page gets while the demos play');
}

for (const width of [360, 390, 768, 1024, 1280, 1440]) {
  check(`nothing scrolls sideways and all words fit at ${width}`, { viewport: { width, height: 800 } }, async (page) => {
    await demosReady(page);
    for (const way of Object.keys(WAYS)) {
      await page.locator(`#tab-${way}`).click();
      const wide = await page.evaluate((screen) => {
        const out = [...document.querySelectorAll('body *')].filter((el) => {
          const { left, right } = el.getBoundingClientRect();
          return (left < -1 || right > screen + 1) && el.checkVisibility() && !el.closest('[data-stage]');
        }).map((el) => el.outerHTML.slice(0, 80));
        return document.documentElement.scrollWidth > screen ? ['the page', ...out] : out;
      }, width);
      assert.deepEqual(wide, [], `wider than ${width} with ${WAYS[way].tab} open`);
    }
    await demosFit(page, width);
  });
}

// The narrowest phone, the widths on both sides of each change of layout, and some in between.
check('the demos fit at the widths in between', {}, async (page) => {
  await demosReady(page);
  for (const width of [320, 335, 359, 375, 430, 640, 641, 670, 740, 741, 900, 1000, 1001, 1050, 1080, 1081, 1160]) {
    await page.setViewportSize({ width, height: 800 });
    await page.waitForFunction((to) => innerWidth === to, width);
    await drawn(page); // and with it, planned again
    await demosFit(page, width);
  }
});

check('the first screen has the headline, both ways to install and the top of the show', {}, async (page) => {
  for (const part of ['h1', '.ways-in .on-computer', '.pill']) {
    const { y, height } = await page.locator(part).boundingBox();
    assert.ok(y > 61 && y + height < 800, `${part} is at ${y}`);
  }
  assert.ok((await page.locator('#show').boundingBox()).y < 800 - 200);
});

check('on a phone the way in is Claude on the web', PHONE, async (page) => {
  assert.equal(await page.getByRole('link', { name: 'Download for Claude Desktop' }).count(), 0);
  assert.equal(await copy(page, page.locator('.pill .copy')), WAYS.web.copies);
  await page.locator('#tool').selectOption('codex');
  await page.locator('.ways-in').getByRole('link', { name: 'Add it to Claude' }).click();
  await arrived(page, 'web');

  await page.locator('#tab-code').click(); // the tab with the most buttons
  const small = await page.locator('button:visible, select:visible, summary:visible, .btn:visible').evaluateAll((buttons) => buttons.map((el) => [el.getBoundingClientRect().height, el.outerHTML.slice(0, 80)]).filter(([height]) => height < 44));
  assert.deepEqual(small, [], 'buttons are 44 pixels tall or more');
  assert.equal(await page.locator('#tool').evaluate((el) => getComputedStyle(el).fontSize), '16px', 'an iPhone zooms the page in on smaller type');
});

check('the menu on a phone opens, closes and leads on', PHONE, async (page) => {
  const menu = page.locator('.menu nav'), button = page.locator('.menu summary');
  await button.click();
  await menu.waitFor();
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'hidden' });
  assert.ok(await button.evaluate((el) => el === document.activeElement));
  await button.click();
  await menu.getByRole('link', { name: 'FAQ' }).click();
  await menu.waitFor({ state: 'hidden' });
  await page.waitForFunction(() => { const { top } = document.querySelector('#faq-t').getBoundingClientRect(); return top > 61 && top < innerHeight; });
});

// ---------- Demos ----------

// The show's buttons row by row, as the lesson has them, and the lower edge of its card. On a phone how sure has a row of
// its own, the main button takes the rest of the row it shares, and what comes next stands under the card.
const ROWS = {
  computer: {
    7150: ['pause next-move', 'edge'],
    10000: ['hint check-off', 'edge'],
    11500: ['how-sure check', 'edge'],
    12800: ['hint try-again', 'edge'],
    17600: ['next done', 'edge'],
  },
  phone: {
    7150: ['pause next-move', 'edge', 'after-2'],
    10000: ['hint check-off', 'edge'],
    11500: ['how-sure', 'hint check', 'edge'],
    12800: ['hint try-again', 'edge'],
    17600: ['done', 'edge', 'after-3'],
  },
};
for (const [screen, options] of [['computer', {}], ['phone', PHONE]]) {
  check(`the show has its buttons where the lesson has them on a ${screen}`, options, async (page) => {
    await demosReady(page);
    for (const [moment, expected] of Object.entries(ROWS[screen])) {
      await stopAt(page, { show: Number(moment) });
      const { rows, left } = await page.evaluate(() => {
        const at = (el) => el.getBoundingClientRect(), things = [{ part: 'edge', x: 0, y: at(document.querySelector('.l-card')).bottom }];
        for (const el of document.querySelectorAll('.lesson :is(.press, .how-sure, .next)')) {
          const { x, top, bottom } = at(el);
          if (el.checkVisibility({ checkOpacity: true })) things.push({ part: el.dataset.part, x, y: (top + bottom) / 2, el });
        }
        const rows = [];
        for (const thing of things.sort((a, b) => a.y - b.y)) {
          if (thing.y - rows.at(-1)?.at(-1).y < 2) rows.at(-1).push(thing);
          else rows.push([thing]);
        }
        const main = things.find(({ el }) => el?.matches('.go')).el, second = things.find(({ el }) => el?.matches('.press:not(.go)'))?.el;
        const row = at(main.closest('.foot')).width - 24, taken = at(main).width + (second ? at(second).width + 8 : 0);
        return { rows: rows.map((row) => row.sort((a, b) => a.x - b.x).map(({ part }) => part).join(' ')), left: row - taken };
      });
      assert.deepEqual(rows, expected, `${moment} ms into the show`);
      if (screen === 'phone') assert.ok(Math.abs(left) < 1, `${left} pixels left beside the main button, ${moment} ms into the show`);
    }
  });
}

// The blue is as wide below the show's windows as beside and above them, when there is no pause button to stand in it.
async function evenRoom(page) {
  const sides = await page.evaluate(() => {
    const frame = document.querySelector('.frame').getBoundingClientRect(), stage = document.querySelector('.stage').getBoundingClientRect();
    return [stage.top - frame.top, frame.right - stage.right, frame.bottom - stage.bottom, stage.left - frame.left];
  });
  assert.equal(new Set(sides.map(Math.round)).size, 1, `the room around the show, from the top round: ${sides}`);
}

// With no demo ever in view, each stays where it starts.
const NEVER_IN_VIEW = () => { window.IntersectionObserver = class { observe() {} }; };

check('each demo starts as the page has it, and moves only by transform and opacity', { before: NEVER_IN_VIEW }, async (page) => {
  await demosReady(page);
  const wrong = await page.evaluate(() => {
    const animations = document.getAnimations(), found = [], seen = new Set(), ids = new Map();
    const look = (el) => (el.checkVisibility({ checkOpacity: true }) ? [+getComputedStyle(el).opacity, ...new DOMMatrix(getComputedStyle(el).transform).toFloat64Array()] : [0]);
    const inDemos = animations.filter((animation) => animation.effect.target.closest('[data-stage]')), live = inDemos.map((animation) => look(animation.effect.target));
    for (const animation of animations) {
      const { target } = animation.effect, name = `${target.closest('[data-demo]').dataset.demo}: ${target.dataset.part ?? target.className}`;
      const props = new Set(animation.effect.getKeyframes().flatMap((key) => Object.keys(key)).filter((key) => !['offset', 'computedOffset', 'easing', 'composite'].includes(key)));
      if (!ids.has(target)) ids.set(target, ids.size);
      for (const prop of props) {
        if (!['transform', 'opacity'].includes(prop)) found.push(`${name} moves by ${prop}`);
        if (seen.has(`${ids.get(target)} ${prop}`)) found.push(`${name} has two animations of ${prop}`);
        seen.add(`${ids.get(target)} ${prop}`);
      }
    }
    for (const animation of animations) animation.cancel();
    for (const [i, { effect: { target } }] of inDemos.entries()) {
      const written = look(target);
      if (written.length !== live[i].length || written.some((n, k) => Math.abs(n - live[i][k]) > .01)) found.push(`${target.closest('[data-demo]').dataset.demo}: ${target.dataset.part ?? target.textContent} starts somewhere else`);
    }
    return found;
  });
  assert.deepEqual(wrong, []);
});

// What the bars, the line under them and the count say after each move of a demo's sort.
function sortMoves(name) {
  const demo = document.querySelector(`[data-demo=${name}]`), bars = [...demo.querySelectorAll('.bars li')], count = demo.querySelector('[data-part=run-count]'), note = demo.querySelector('[data-part=run-note]');
  const animations = document.getAnimations().filter((animation) => demo.contains(animation.effect.target)), { duration } = animations[0].effect.getTiming();
  const keys = animations.find((animation) => animation.effect.target === count).effect.getKeyframes();
  const starts = keys.filter((key, i) => key.transform !== keys[i - 1]?.transform).map((key) => key.offset * duration).slice(1); // the first line is there from the start
  const line = (strip) => { const { top } = strip.parentElement.getBoundingClientRect(); return [...strip.children].find((u) => Math.abs(u.getBoundingClientRect().top - top) < 2)?.textContent; };
  return starts.map((start, i) => {
    for (const animation of animations) {
      animation.pause();
      animation.currentTime = (starts[i + 1] ?? start + 30) - 1.5;
    }
    const row = bars.map((el) => ({ el, left: el.getBoundingClientRect().left })).sort((a, b) => a.left - b.left).map(({ el }) => el);
    const color = (el) => [...el.children].filter((cover) => +getComputedStyle(cover).opacity > .5).at(-1)?.className ?? 'in place';
    return { array: row.map((el) => Number(el.textContent)), colors: row.map(color), count: line(count), note: line(note) };
  });
}

check('the sorts on the page are the ones the lesson runs', { before: NEVER_IN_VIEW }, async (page) => {
  await demosReady(page);
  assert.equal(Object.keys(ALGORITHMS).length, 6);
  await page.getByText('Six ways to sort').waitFor();
  for (const name of ['show', 'sorts']) {
    const numbers = (await page.locator(`[data-demo=${name}] .bars`).getAttribute('data-bars')).split(',').map(Number);
    const sort = trace('quick', numbers), moves = await page.evaluate(sortMoves, name), placed = new Set();
    assert.equal(moves.length, sort.steps.length);
    for (const [i, { op, i: at, j: and, tag, array }] of sort.steps.entries()) {
      if (op === 'done') placed.add(at);
      const color = (place) => {
        if (placed.has(place)) return 'in place';
        if (op === 'swap' && [at, and].includes(place)) return 'swapped';
        if (op === 'compare' && place === at) return 'checked';
        return place === tag?.at ? 'pivot' : 'plain';
      };
      const { note, ...move } = moves[i];
      assert.deepEqual(move, { array, colors: array.map((_, place) => color(place)), count: `Move ${i + 1} of ${sort.steps.length}` }, `${name}, move ${i + 1}: ${note}`);
      if (op === 'compare') assert.equal(note, `Is ${array[at]} smaller than ${array[and]}? ${array[at] < array[and] ? 'Yes' : 'No'}.`);
    }
    const swaps = sort.steps.filter((step) => step.op === 'swap').length, inOrder = trace('quick', sort.output);
    assert.equal(await page.locator(`[data-demo=${name}] [data-part=run-note] u`).last().textContent(), `Sorted: ${sort.comparisons} comparisons, ${swaps} swaps.`);
    if (name === 'show') assert.match(await page.locator('[data-part=correct]').first().textContent(), new RegExp(`take ${inOrder.comparisons} comparisons in order, but ${sort.comparisons} shuffled`));
  }
});

check('a demo plays when it is in view, stops when told, and turns when dragged', {}, async (page) => {
  await demosReady(page);
  const states = (name) => page.evaluate((demo) => [...new Set(document.getAnimations().filter((animation) => animation.effect.target.closest(`[data-demo=${demo}]`)).map((animation) => animation.playState))].join(), name);
  const until = (name, state) => assert.doesNotReject(page.waitForFunction(([demo, want]) => document.getAnimations().filter((animation) => animation.effect.target.closest(`[data-demo=${demo}]`)).every((animation) => animation.playState === want), [name, state]), `${name} is not ${state}`);
  await until('show', 'running');
  assert.equal(await states('runs'), 'paused');
  await page.getByRole('button', { name: 'Pause the lesson demo' }).click();
  await until('show', 'paused');
  await page.getByRole('button', { name: 'Play the lesson demo' }).click();
  await until('show', 'running');

  const moves = page.locator('[data-demo=moves]'), side = () => page.locator('.camera').evaluate((el) => getComputedStyle(el).transform);
  await moves.scrollIntoViewIfNeeded();
  await until('moves', 'running');
  const { x, y, width } = await moves.boundingBox(), first = await side();
  await page.mouse.move(x + width / 2, y + 120);
  await page.mouse.down();
  await page.mouse.move(x + width / 2 + 60, y + 120);
  await page.mouse.up();
  assert.notEqual(await side(), first);
});

check('with less motion asked for, nothing moves', { reducedMotion: 'reduce' }, async (page) => {
  const moving = () => page.evaluate(() => document.getAnimations().length);
  await page.evaluate(() => document.fonts.ready);
  await drawn(page);
  assert.equal(await moving(), 0);
  assert.equal(await page.locator('[data-pause]:visible').count(), 0, 'nothing to pause');
  await evenRoom(page);
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), 'auto');
  assert.equal(await page.locator('[data-part=correct]').first().evaluate((el) => getComputedStyle(el).opacity), '1');
  await page.locator('.questions summary').first().click();
  assert.equal(await moving(), 0, 'a question opens at once');
  await page.emulateMedia({ reducedMotion: 'no-preference' }); // the setting changes: the demos start, and stop again
  await demosReady(page);
  assert.ok(await moving() > 100);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => document.getAnimations().length === 0);
});

// ---------- Without the script ----------

for (const width of [360, 1280]) {
  check(`without JavaScript every way can be read at ${width}`, { javaScriptEnabled: false, viewport: { width, height: 800 } }, async (page) => {
    const kit = await page.locator('.kit').innerText();
    for (const { tab, copies, windows, opens, says } of Object.values(WAYS)) {
      for (const text of [tab, copies, windows, says]) assert.ok(!text || kit.includes(text), `not there to read: ${text}`);
      if (opens) assert.ok(await page.locator('.kit .btn:visible').evaluateAll((links, to) => links.some((link) => link.getAttribute('href') === to), opens), `no button for ${tab}`);
    }
    assert.equal(await page.locator('.pill a:visible').getAttribute('href'), '#install');
    assert.equal(await page.locator('button:visible, select:visible').count(), 0, 'no buttons that do nothing');
    assert.deepEqual(await page.evaluate(misfits), []);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await evenRoom(page);

    // The demos stand at their ends: what comes and goes on the way there is not to be seen.
    const seen = (demo) => page.locator(`[data-demo=${demo}] [data-stage]`).evaluate((stage) => {
      const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT), words = [];
      while (walker.nextNode()) if (walker.currentNode.parentElement.checkVisibility({ checkOpacity: true })) words.push(walker.currentNode.data.trim());
      return words.join(' ');
    });
    for (const [demo, there, gone] of [['show', 'Correct', 'Not quite'], ['tides', 'Two bulges, so two high tides.', 'Not quite'], ['runs', 'Correct', null], ['sorts', 'Sorted: 17 comparisons, 4 swaps.', null], ['reads', 'Ready', null]]) {
      const words = await seen(demo);
      assert.ok(words.includes(there), `${demo} does not show: ${there}`);
      assert.ok(!gone || !words.includes(gone), `${demo} still shows: ${gone}`);
    }
  });
}

// ---------- The page itself ----------

check('links, ids, icons and the tags for search and sharing', {}, async (page) => {
  const { ids, links, uses, symbols, meta, title, canonical } = await page.evaluate(() => {
    const all = (q, get) => [...document.querySelectorAll(q)].map(get);
    return {
      ids: all('[id]', (el) => el.id),
      links: all('a[href], link[href]', (el) => el.getAttribute('href')),
      uses: all('use', (el) => el.getAttribute('href').slice(1)),
      symbols: all('symbol', (el) => el.id),
      meta: Object.fromEntries(all('meta[content]', (el) => [el.getAttribute('property') ?? el.name, el.content])),
      title: document.title,
      canonical: document.querySelector('link[rel=canonical]').href,
    };
  });
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], 'an id is there twice');
  assert.deepEqual([...new Set(uses)].sort(), [...symbols].sort(), 'icons used, and icons there');
  const downloads = await page.locator('a', { hasText: 'Download' }).evaluateAll((all) => all.map((a) => a.getAttribute('href')));
  assert.deepEqual(downloads, [FILE, FILE, FILE], 'the download at the top, in its tab and at the foot');
  for (const link of new Set(links)) {
    if (link.startsWith('#')) assert.ok(ids.includes(link.slice(1)), `nowhere to go: ${link}`);
    else if (!/^\w+:/.test(link)) assert.equal((await page.request.get(site.address + link)).status(), 200, link);
  }

  assert.ok(title.length > 20 && title.length <= 60, title);
  assert.ok(meta.description.length > 80 && meta.description.length <= 160, meta.description);
  assert.equal(canonical, ADDRESS);
  assert.equal(meta['og:url'], ADDRESS);
  for (const tag of ['og:type', 'og:title', 'og:description', 'og:image:alt']) assert.ok(meta[tag], `no ${tag}`);
  assert.equal(meta['twitter:card'], 'summary_large_image');
  assert.equal(meta['og:image'], `${ADDRESS}share.png`);
  const picture = await readFile(join(SITE, 'share.png'));
  assert.deepEqual([picture.readUInt32BE(16), picture.readUInt32BE(20)], [1200, 630]);
  assert.deepEqual([meta['og:image:width'], meta['og:image:height']], ['1200', '630']);
});

check('the browser is told to load nothing from anywhere else', {}, async (page) => {
  const policy = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  const rules = Object.fromEntries(policy.split('; ').map((rule) => [rule.split(' ')[0], rule.slice(rule.indexOf(' ') + 1)]));
  assert.equal(rules['default-src'], "'self'");
  for (const [name, from] of Object.entries(rules)) assert.ok(["'self'", "'none'"].includes(from), `${name} ${from}`);
});

check('the show counts the sources it lists', { reducedMotion: 'reduce' }, async (page) => {
  const said = await page.locator('[data-part=ready] b').textContent();
  const listed = await page.locator('[data-demo=show] .sources small').allTextContents();
  assert.equal(said, `${listed.length} sources from ${new Set(listed).size} sites.`);
});
