// Checks the website in a real browser, the way its visitors use it: node site/tools/check.mjs      (with --packed: the script that goes live, once pack.mjs has made it)
// What there is to check it reads from the page itself: the subjects of the first screen, and the lessons. What the pictures have in common is checked by hero.mjs. Each check gets a fresh page, and also fails on a page error, a missing file or a request to anywhere else.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import sharp from 'sharp';
import LESSONS from '../lessons/lessons.js';
import { chromium, serve, SITE } from './serve.mjs';

const read = async (file) => (await readFile(join(SITE, file), 'utf8')).replaceAll('\r\n', '\n'); // as git may end the lines on Windows
const RUNS = (await Promise.all(Object.values(LESSONS).map(async ({ page }) => ((await read(page.replace('.html', '-words.js'))).includes('"type":"code"') ? page : null)))).filter(Boolean); // the lessons that run some Python
const [html, ours] = await Promise.all([read('index.html'), readFile(join(SITE, '../package.json'), 'utf8').then(JSON.parse)]);
const LEAST = Number((await read('style.css')).match(/\.lesson \{[^}]*?height: (\d+)px;/)[1]); // how high the box of a lesson is before it starts, and never less while it runs

const ADDRESS = 'https://learn-mcp.pages.dev/';
const FILE = 'https://github.com/wilsont306/visualize-mcp/releases/latest/download/visualize-mcp.mcpb';
const NODE = 'Needs Node 20.6 or newer.';

// Every way to install: its tab, the exact text its copy button gives (on Windows, where that differs), the address its button opens, what it has to say, and where a link in that leads. The commands were tried; change one here only with the page, and try it again.
const WAYS = {
  agent: { tab: 'Your agent', copies: 'Add the "visualize" MCP server for me. It runs with the command npx -y visualize-mcp', says: NODE },
  desktop: { tab: 'Claude Desktop', opens: FILE, says: 'Download the file, double-click it and confirm.' },
  web: { tab: 'Claude web', copies: 'https://learn-mcp.wilstang306.workers.dev/mcp', says: 'In Claude, open Plugins → Add → Add custom connector, then paste this.', leads: 'https://claude.ai/customize/connectors' }, // the page that Claude's own help sends one to: https://claude.com/docs/connectors/custom/add-unlisted
  code: {
    tab: 'Claude Code',
    copies: 'claude mcp add --scope user --transport stdio visualize -- npx -y visualize-mcp',
    windows: 'claude mcp add --scope user --transport stdio visualize "--" npx -y visualize-mcp',
    says: NODE,
  },
  codex: { tab: 'Codex', copies: 'codex mcp add visualize -- npx -y visualize-mcp', says: NODE },
  gemini: { tab: 'Gemini CLI', copies: 'gemini mcp add --scope user visualize npx -- -y visualize-mcp', says: NODE },
  cursor: { tab: 'Cursor', opens: 'cursor://anysphere.cursor-deeplink/mcp/install?name=visualize&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyIteSIsInZpc3VhbGl6ZS1tY3AiXX0=', says: NODE },
  vscode: {
    tab: 'VS Code',
    opens: 'vscode:mcp/install?%7B%22name%22%3A%22visualize%22%2C%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22visualize-mcp%22%5D%7D',
    copies: `code --add-mcp '{"name":"visualize","command":"npx","args":["-y","visualize-mcp"]}'`,
    windows: String.raw`code --add-mcp '{\"name\":\"visualize\",\"command\":\"npx\",\"args\":[\"-y\",\"visualize-mcp\"]}'`,
    says: NODE,
  },
};
const OLD_LINKS = { 'install-oneclick': 'desktop', 'install-npx': 'desktop', 'install-code': 'code', 'install-hosted': 'web' };

// The subjects in the row under the box, and the question of each, which stands over it.
const SUBJECTS = [...html.matchAll(/data-subject="(\w+)" data-asks="([^"]+)"/g)].map(([, subject, asks]) => ({ subject, asks }));

// The page shows the commands for the system it is opened on. So that the checks see the same on every computer, each page says it is on a Mac, unless its check says otherwise.
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36';
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, SMALL = { width: 360, height: 640 }; // the less there is to draw, the quicker

// Python for the lessons that run some is 6 MB from elsewhere. In its place the lesson gets this, which prints 20 whatever it is to run.
const PYTHON = /^https:\/\/cdn\.jsdelivr\.net\/npm\/pyodide@[\d.]+\/pyodide\.mjs$/, PRINTS_20 = {
  contentType: 'text/javascript',
  headers: { 'access-control-allow-origin': '*' },
  body: `let print;
    export const loadPyodide = async () => ({
      setStdin() {}, setStderr() {}, setStdout({ batched }) { print = batched; }, globals: { get: () => () => ({ destroy() {} }) },
      runPython: () => () => {}, runPythonAsync: async (code) => { if (code) print('20'); },
    });`,
};

// Two browsers: one draws the box in 3D, without a graphics card and so slowly; the other has no 3D, and is quick.
const site = await serve({ packed: process.argv.includes('--packed') }), solid = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), flat = await chromium.launch({ args: ['--disable-3d-apis'] });

// `loses`: files are held back on purpose, and the browser says so.
function check(name, { path = '', before, three = false, loses = false, ...options }, run) {
  it(name, async (t) => {
    const context = await (three ? solid : flat).newContext({ userAgent: MAC, viewport: { width: 1280, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'], ...options });
    context.setDefaultTimeout(three ? 40000 : 5000);
    if (before) await context.addInitScript(before);
    await context.route(PYTHON, (route) => route.fulfill(PRINTS_20));
    const page = await context.newPage(), trouble = [];
    page.on('pageerror', (error) => trouble.push(error.message));
    page.on('console', (message) => { if (['error', 'warning'].includes(message.type())) trouble.push(message.text()); });
    page.on('response', (response) => { if (response.status() >= 400) trouble.push(`${response.status()} for ${response.url()}`); });
    page.on('request', (request) => { if (!request.url().startsWith(site.address) && !/^(blob|data):/.test(request.url()) && !PYTHON.test(request.url())) trouble.push(`a request to ${request.url()}`); });
    let failed;
    try {
      await page.goto(site.address + path);
      await run(page, t, context);
    } catch (error) {
      failed = error;
    }
    await context.close();
    assert.deepEqual(trouble.filter((text) => !/WebGL|GL Driver/.test(text) && !(loses && /ERR_FAILED|dynamically imported|spoilt/.test(text))), []); // first, since it is often why the rest failed
    if (failed) throw failed;
  });
}

const ways = (page) => page.locator('.way:visible').evaluateAll((open) => open.map((way) => way.id.slice('install-'.length)));
const opened = (page, way) => page.waitForFunction((id) => [...document.querySelectorAll('.way')].every((each) => each.checkVisibility() === (each.id === id)), `install-${way}`);

// Presses a copy button and gives what a paste would then give.
async function copy(page, button) {
  await page.evaluate(() => navigator.clipboard.writeText(' '));
  await button.click();
  return (await page.waitForFunction(() => navigator.clipboard.readText().then((text) => text !== ' ' && text))).jsonValue();
}

// In the page: until the next picture of it is on the screen.
const frame = () => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });

// Goes down the page as a reader does, so that all of it has been in view.
async function through(page) {
  const { high, step } = await page.evaluate(() => ({ high: document.documentElement.scrollHeight, step: innerHeight / 2 }));
  for (let y = 0; y < high; y += step) {
    await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
    await page.evaluate(frame);
  }
}

// Words that stick out of the box around them, that are cut off, or that lie on other words. Not in the pictures.
function misfits() {
  const found = [], taken = [], walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode, words = node.data.trim().slice(0, 40), el = node.parentElement;
    if (!words || !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) || el.closest('.sr, .skip, .hero-frame, svg, option, noscript')) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const at of range.getClientRects()) {
      const pane = el.closest('.passage')?.getBoundingClientRect(); // on a phone the page of the book is a window on its text
      if (pane && (at.bottom < pane.top + 1 || at.top > pane.bottom - 1)) continue;
      if (at.left < -1 || at.right > innerWidth + 1) found.push(`“${words}” leaves the page`);
      for (let box = el; box !== document.body; box = box.parentElement) {
        const { overflow, overflowX, backgroundColor, borderLeftWidth, display } = getComputedStyle(box);
        if (overflowX === 'auto') break; // what one can push in it
        if (display === 'inline' || display === 'contents' || (overflow === 'visible' && backgroundColor === 'rgba(0, 0, 0, 0)' && borderLeftWidth === '0px')) continue;
        const edge = box.getBoundingClientRect();
        if (at.left < edge.left - 1 || at.right > edge.right + 1 || at.top < edge.top - 1 || at.bottom > edge.bottom + 1) found.push(`“${words}” sticks out of ${box.className || box.localName}`);
        if (box.matches('.strip-was, .opens')) break; // they lie over the edge of their sheet
      }
      const middle = { left: at.left, right: at.right, top: at.top + at.height * .3, bottom: at.bottom - at.height * .3 }; // lines may be set close, letters may not touch
      for (const other of taken) if (other.node !== node && middle.left < other.right - 1 && middle.right > other.left + 1 && middle.top < other.bottom && middle.bottom > other.top) found.push(`“${words}” lies on “${other.words}”`);
      taken.push({ node, words, ...middle });
    }
  }
  return [...new Set(found)];
}

// Words that do not stand out enough from what is behind them. Not in the pictures of the first screen.
function weak() {
  const canvas = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true }), found = new Set();
  const rgb = (color) => { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = color; canvas.fillRect(0, 0, 1, 1); return [...canvas.getImageData(0, 0, 1, 1).data]; };
  const light = (color) => { const [r, g, b] = rgb(color).map((c) => (c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const el = walker.currentNode.parentElement, words = walker.currentNode.data.trim();
    if (!words || !el.checkVisibility() || el.closest('.sr, .skip, .hero-frame, option')) continue;
    let under = el, marked = false;
    for (; under && rgb(getComputedStyle(under).backgroundColor)[3] < 230; under = under.parentElement) marked ||= /255, 2(33|26), 1/.test(getComputedStyle(under).backgroundImage);
    const { color, fill, fontSize } = getComputedStyle(el), a = light(el.closest('svg') ? fill : color);
    for (const behind of [getComputedStyle(under ?? document.body).backgroundColor, ...(marked ? ['#ffe27a'] : [])]) {
      const b = light(behind), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      if (ratio < (parseFloat(fontSize) >= 24 ? 3 : 4.5)) found.add(`${ratio.toFixed(1)} “${words.slice(0, 40)}”`);
    }
  }
  return [...found];
}

// ---------- The first screen ----------

const drawn = (page, subject) => page.waitForFunction((it) => document.documentElement.dataset.ready === it, subject);
const said = (page, asks) => page.waitForFunction((words) => document.querySelector('.question').textContent === words, asks);
const boxOf = (page, subject) => page.locator(`.hero-frame[data-of=${subject}]`);

// Where the line in the box has come to rest, in hundredths of the way across: it stays there for a while, and for some frames, since on a busy computer one alone can take that long.
const STAYS = 400, FRAMES = 8;
const rests = (line, below = 100) => line.evaluate((range, [below, stays, frames]) => new Promise((done) => {
  let was = range.value, since = performance.now(), still = 0;
  requestAnimationFrame(function look(now) {
    if (range.value !== was) [was, since, still] = [range.value, now, 0];
    if (was < below && now - since > stays && still++ > frames) done(Number(was));
    else requestAnimationFrame(look);
  });
}), [below, STAYS, FRAMES]);

// When the way there is over, also a moment after: until then what has come up cannot be pressed.
const there = (box, what = ':not(.near, .telling)') => box.locator(`.hero-stage${what}:not(.flies, .fresh)`).waitFor();

// Goes up to a part by its name in the picture, and back to where all the names are.
async function visit(box, name, press, back) {
  const words = await name.innerText(), names = box.locator('.names button:visible'), all = await names.allInnerTexts();
  await press(name);
  await there(box, '.near');
  assert.equal(await box.locator('.about b').innerText(), words);
  assert.ok((await box.locator('.about span').innerText()).length > 10, `${words}: nothing is said about it`);
  await back();
  await there(box);
  assert.deepEqual(await names.allInnerTexts(), all, `back from ${words}`);
}

const firstScreen = () => {
  // The widths where the layout changes, with one on either side, and those that people have.
  for (const [name, widths] of Object.entries({ phones: [320, 360, 390, 430, 540, 599, 600, 700], computers: [701, 760, 820, 1024, 1280, 1366, 1440, 1536, 1920] })) {
    check(`the first screen fits into every window on ${name}, and its box is as large as it can be`, {}, async (page) => {
      for (const width of widths) {
        for (const height of [640, 700, 759, 760, 839, 844, 900, 1080, 1200]) {
          await page.setViewportSize({ width, height });
          await page.evaluate(frame);
          const { headline, wrapped, order, box, subjects } = await page.evaluate(() => {
            const one = (what) => document.querySelector(what), question = one('.question'), asks = question.textContent;
            const lines = (el) => { const range = document.createRange(); range.selectNodeContents(el); const all = [...range.getClientRects()].filter((at) => at.width > 2); return Math.max(...all.map((at) => at.top)) < Math.min(...all.map((at) => at.bottom)) ? 1 : 2; };
            const wrapped = [...document.querySelectorAll('.subjects button')].map((tab) => tab.dataset.asks).filter((words) => { question.textContent = words; return lines(question) > 1; });
            question.textContent = asks;
            const at = Object.fromEntries(['.top', 'h1', '.ways-in', '.question', '.hero-card', '.subjects'].map((what) => [what, one(what).getBoundingClientRect()]));
            const order = Object.entries(at).filter(([, { top }], i, all) => i && top < all[i - 1][1].bottom).map(([what]) => what);
            return { headline: lines(one('h1')), wrapped, order, box: at['.hero-card'], subjects: at['.subjects'].bottom };
          }), where = `at ${width} by ${height}`;
          assert.equal(headline, width > 700 && height < 760 ? 1 : 2, `the headline has ${headline} lines ${where}`);
          assert.deepEqual(wrapped, [], `a question does not fit into a line ${where}`);
          assert.deepEqual(order, [], `it lies on what stands above it ${where}`);
          assert.deepEqual([await page.evaluate(() => document.documentElement.scrollWidth), await page.evaluate(misfits)], [width, []], where);
          if (width <= 700) assert.ok(box.width >= width - 30 && box.height >= 400 && box.top < height - 150, `the box is ${box.width} by ${box.height}, from ${box.top} on ${where}`); // so that a finger finds the parts, and one sees that there is something
          else {
            assert.ok(subjects <= height, `the subjects are out of sight ${where}`);
            assert.ok(box.width >= Math.min(1040, width - 40) && box.height >= 290, `the box is ${box.width} by ${box.height} ${where}`);
            assert.ok(box.height > Math.min(580, width / 2 - 20) - 1 || box.height < 291 || height - subjects < 26, `the box could be higher than ${box.height} ${where}`); // higher than about half its width only its corners would grow
          }
        }
      }
    });
  }

  check('on the first screen there is a headline and buttons, and no small grey words', {}, async (page) => {
    assert.deepEqual(await page.locator('.hero-words > *').evaluateAll((all) => all.map((el) => el.matches('h1, .ways-in'))), [true, true]);
    const grey = await page.locator('.top, .hero-words, .question, .subjects').evaluateAll((parts) => parts.flatMap((part) => [part, ...part.querySelectorAll('*')])
      .filter((el) => el.checkVisibility() && [...el.childNodes].some((node) => node.nodeType === 3 && node.data.trim()) && !['rgb(29, 36, 51)', 'rgb(255, 255, 255)'].includes(getComputedStyle(el).color)).map((el) => el.textContent.trim()));
    assert.deepEqual(grey, []);
  });

  // Of each window two pictures, with the drawings at the sides and without them: where the two differ there is some of a drawing.
  check('each subject has its drawings at the sides or under the subjects, and none of them comes near a word or a button', { reducedMotion: 'reduce' }, async (page) => {
    await page.evaluate(() => { const bare = new CSSStyleSheet(); bare.replaceSync('.bare .hero-first::before { visibility: hidden; } * { transition: none !important; }'); document.adoptedStyleSheets = [bare]; });
    const found = [], look = async (high) => sharp(await page.screenshot({ fullPage: true, clip: { x: 0, y: 0, width: page.viewportSize().width, height: high } })).removeAlpha().raw().toBuffer();
    for (const [width, height] of [[2560, 1300], [1866, 860], [1440, 640], [1286, 800], [1241, 1000], [1240, 800], [1200, 1800], [1024, 768], [760, 700], [390, 844], [320, 568]]) {
      await page.setViewportSize({ width, height });
      for (const { subject } of SUBJECTS) {
        await page.locator(`.subjects [data-subject=${subject}]`).dispatchEvent('click'); await page.waitForLoadState('networkidle');
        const { high, words, end, where, files } = await page.evaluate(() => {
          for (const one of document.getAnimations()) one.finish();
          const near = (el, by) => { const words = document.createRange(); words.selectNodeContents(el); const { left, top, right, bottom } = (el.matches('a, button, div') ? el : words).getBoundingClientRect(); return [el.textContent.trim().replace(/\s+/g, ' '), Math.max(0, Math.floor(left - by)), Math.floor(top + scrollY - by), Math.min(innerWidth, Math.ceil(right + by)), Math.ceil(bottom + scrollY + by)]; };
          const words = [...document.querySelectorAll('h1 .line, .ways-in > *, .question, .subjects button, #what h2')].filter((el) => el.checkVisibility()).map((el) => near(el, 6)); const first = document.querySelector('.hero-first'); return { words, high: Math.max(...words.map((one) => one[4])), end: Math.floor(first.getBoundingClientRect().bottom + scrollY), where: getComputedStyle(first).getPropertyValue('--where').trim(), files: getComputedStyle(first, '::before').backgroundImage.match(/\w+-\w+(?=\.svg)/g) };
        });
        const drawn = await look(high); await page.evaluate(() => document.body.classList.add('bare')); const plain = await look(high); await page.evaluate(() => document.body.classList.remove('bare'));
        const differs = (x, y) => { const at = (y * width + x) * 3; return Math.abs(drawn[at] - plain[at]) + Math.abs(drawn[at + 1] - plain[at + 1]) + Math.abs(drawn[at + 2] - plain[at + 2]) > 12; };
        assert.deepEqual(files, (where === 'sides' ? ['left', 'right'] : ['foot']).map((part) => `${subject}-${part}`), `${width}x${height}`);
        const half = [0, 0]; for (let y = 0; y < high; y += 2) for (let x = 0; x < width; x += 2) half[+(x * 2 > width)] += differs(x, y); if (Math.min(...half) < 100) found.push(`${width}x${height}, ${subject}: hardly a drawing (${half.join(' at the left, ')} at the right)`);
        if (where === 'foot' && width > 700) { let on = 0; for (let y = 0; y < end; y++) for (let x = 0; x < width; x++) on += differs(x, y); if (on) found.push(`${width}x${height}, ${subject}: ${on} dots of the strip at the foot of the first screen`); }
        for (const [says, left, top, right, bottom] of words) { let on = 0; for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) on += differs(x, y); if (on) found.push(`${width}x${height}, ${subject}: ${on} dots of a drawing at “${says}”`); }
      }
    }
    assert.deepEqual(found, []);
  });

  check('with larger letters nothing of the first screen runs out of the window', {}, async (page) => {
    await page.evaluate(() => { const wider = new CSSStyleSheet(); wider.replaceSync('.hero-words * { letter-spacing: .12em !important; word-spacing: .16em !important; }'); document.adoptedStyleSheets = [wider]; });
    for (const width of [320, 390, 640, 761, 800, 861, 1024, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const out = await page.locator('.hero-words :is(.line, .btn)').evaluateAll((all) => all.filter((el) => { const { left, right } = el.getBoundingClientRect(); return left < 0 || right > innerWidth; }).map((el) => el.textContent.trim()));
      assert.deepEqual([out, await page.evaluate(() => document.documentElement.scrollWidth)], [[], width], `at ${width}`);
    }
  });

  check('without 3D the page of a textbook stands in the box, and there is nothing to press', {}, async (page) => {
    await said(page, SUBJECTS[0].asks);
    const box = boxOf(page, SUBJECTS[0].subject);
    assert.ok(await box.locator('.book img').evaluate((img) => img.checkVisibility() && img.complete && img.naturalWidth > 0));
    assert.match(await box.locator('.book figcaption').innerText(), /^Figure \d/);
    assert.equal(await box.locator('button:visible, input:visible, canvas').count(), 0);
  });

  check('without the styles of the box the page of a textbook stands there too, and nothing grows', { three: true, loses: true }, async (page) => {
    await page.route('**/hero/hero.css', (route) => route.abort());
    await afresh(page);
    await page.waitForFunction(() => performance.getEntriesByType('resource').some(({ name }) => name.endsWith('/hero/picture.js')));
    await page.evaluate(() => document.fonts.ready.then(() => {}));
    const high = () => page.evaluate(() => document.documentElement.scrollHeight), before = await high();
    await page.waitForTimeout(1500); // the 3D would have come, and the box and the drawing in it would have made each other larger ever since
    assert.equal(await high(), before);
    assert.equal(await page.locator('canvas').count(), 0);
    assert.ok(await boxOf(page, SUBJECTS[0].subject).locator('.book img').evaluate((img) => img.checkVisibility() && img.naturalWidth > 0));
  });

  check('where the 3D of a subject does not come the page of the textbook stays, and its button tries again', { three: true, loses: true, viewport: SMALL }, async (page) => {
    await drawn(page, SUBJECTS[0].subject); // or what is held back would be missing in this one
    for (const [{ subject }, files] of [[SUBJECTS[1], '**/hero/scenes/*.js'], [SUBJECTS[2], '**/hero/scenes/*-parts.js']]) { // what the page asks for, and what only its worker does
      const box = boxOf(page, subject), tab = page.locator(`.subjects [data-subject=${subject}]`);
      await page.route(files, (route) => route.abort());
      await Promise.all([Promise.race([page.waitForEvent('console', (message) => /dynamically imported/.test(message.text())), page.waitForEvent('pageerror')]), tab.click()]);
      await box.locator('.hero-stage').waitFor({ state: 'detached' });
      assert.ok(await box.locator('.book img').isVisible());
      await page.unroute(files);
      await tab.click();
      await drawn(page, subject);
      assert.ok(await box.locator('canvas').isVisible());
    }
  });

  check('nor does it stay half made where drawing it goes wrong', { three: true, loses: true, viewport: SMALL }, async (page) => {
    await drawn(page, SUBJECTS[0].subject);
    const [, { subject }] = SUBJECTS, box = boxOf(page, subject), tab = page.locator(`.subjects [data-subject=${subject}]`);
    await page.route('**/hero/scenes/*-story.js', async (route) => { // the first time its story is asked for, and only then
      const answer = await route.fetch(), body = (await answer.text()).replace(/^export function story\(phone\) \{/m, 'let times = 0;\n$& if (!times++) throw new Error("spoilt");');
      await route.fulfill({ response: answer, body });
    });
    await Promise.all([page.waitForEvent('console', (message) => /spoilt/.test(message.text())), tab.click()]);
    await box.locator('.hero-stage').waitFor({ state: 'detached' });
    assert.ok(await box.locator('.book img').isVisible());
    await tab.click();
    await drawn(page, subject);
    assert.equal(await box.locator('.hero-stage').count(), 1);
  });

  check('type that hangs does not hold up the 3D', { three: true, viewport: SMALL }, async (page) => {
    await page.route('**/*.woff2', () => {}); // never answered
    await page.goto('about:blank');
    await page.goto(site.address, { waitUntil: 'commit' });
    await drawn(page, SUBJECTS[0].subject);
    assert.ok(await boxOf(page, SUBJECTS[0].subject).locator('canvas').isVisible());
  });

  // Whoever wants less movement sees these two all the same: they are how one learns what the line is for, and that the subjects lie side by side.
  for (const reducedMotion of ['reduce', 'no-preference']) check(`the line comes in from the right when one comes to the page, and with another subject once more (${reducedMotion})`, { three: true, viewport: SMALL, reducedMotion }, async (page) => {
    for (const { subject } of SUBJECTS.slice(0, 2)) {
      if (subject !== SUBJECTS[0].subject) await page.locator(`.subjects [data-subject=${subject}]`).click();
      const stood = await page.evaluate(([subject, stays, frames]) => new Promise((done) => {
        const at = []; let since = performance.now(), still = 0;
        requestAnimationFrame(function look(now) {
          const range = document.querySelector(`[data-of=${subject}] .seam-range`), to = range && !range.hidden ? Number(range.value) : null;
          if (to !== null && to !== at.at(-1)) { at.push(to); since = now; still = 0; }
          if (at.at(-1) < 100 && now - since > stays && still++ > frames) done(at); else requestAnimationFrame(look);
        });
      }), [subject, STAYS, FRAMES]);
      assert.ok(stood[0] === 100 && stood.length > 5 && stood.every((to, i) => !i || to < stood[i - 1]) && stood.at(-1) > 10 && stood.at(-1) < 90, `${subject}: ${stood.join(' ')}`);
    }
  });

  check('another subject slides in from its side of the row, its question with it, and goes on from where it is when one presses again', { reducedMotion: 'reduce' }, async (page) => {
    // Presses, and stops all that moves so many milliseconds later. Where the frames and the questions that one sees are then, in boxes from their place, and what is said.
    const press = (subject, ms) => page.evaluate(([subject, ms]) => {
      const box = document.querySelector('.hero-card'), at = (el) => +(new DOMMatrix(getComputedStyle(el).transform).m41 / box.clientWidth).toFixed(2), places = () => Object.fromEntries([...box.children].filter((frame) => !frame.hidden).map((frame) => [frame.dataset.of, at(frame)])), before = places();
      document.querySelector(`.subjects [data-subject=${subject}]`).click();
      const moves = document.getAnimations().filter(({ effect }) => effect.target.closest('.hero-first')), begins = (moves.forEach((one) => { one.pause(); one.currentTime = 0; }), places());
      for (const one of moves) one.currentTime = Math.min(ms, one.effect.getComputedTiming().endTime - 1); // one that is over could not be told to end
      const questions = [...document.querySelectorAll('.question')], [asks] = questions;
      return { before, begins, on: places(), asks: asks.textContent, asksAt: at(asks), gone: questions.slice(1).map((one) => [one.id, one.getAttribute('aria-hidden'), one.getAttribute('aria-live')].join()), inert: [...box.children].filter((frame) => !frame.hidden && frame.inert).map((frame) => frame.dataset.of), wide: document.documentElement.scrollWidth };
    }, [subject, ms]);
    const over = async (subject) => {
      await page.evaluate(() => { for (const one of document.getAnimations()) one.finish(); });
      await drawn(page, subject);
      assert.deepEqual(await page.evaluate(() => [[...document.querySelectorAll('.hero-frame:not([hidden])')].map((one) => one.dataset.of + one.inert + getComputedStyle(one).transform), document.querySelectorAll('.question').length, document.querySelectorAll('.turning').length]), [[`${subject}falsenone`], 1, 0]);
    };
    await drawn(page, 'biology');
    for (const [from, to, by] of [['biology', 'chemistry', 1], ['chemistry', 'cs', -1], ['cs', 'physics', 1], ['physics', 'biology', -1]]) {
      const { begins, on, asks, asksAt, gone, inert, wide } = await press(to, 325);
      assert.deepEqual(begins, { [from]: 0, [to]: by }, `from ${from} to ${to}`);
      assert.ok(on[to] * by > 0 && on[to] * by < 1 && Math.abs(on[to] - on[from] - by) < .02 && Math.abs(on[to] - asksAt) < .02, `halfway they stand at ${JSON.stringify(on)}, the question at ${asksAt}`);
      assert.deepEqual([asks, gone, inert.length, wide], [SUBJECTS.find(({ subject }) => subject === to).asks, [',true,'], 2, 1280]);
      await over(to);
    }
    let last; // one after the other, too soon each time: further on, still further on, back to the one before, and to one that has been left behind
    for (const to of ['chemistry', 'maths', 'chemistry', 'biology', 'physics', 'cs']) {
      const { before, begins, asks, wide } = await press(to, 200);
      for (const [subject, at] of Object.entries(before)) if (Math.abs(at) < .98) assert.ok(Math.abs(at - begins[subject]) < .02, `${subject} jumps from ${at} to ${begins[subject]} with a press on ${to}`);
      if (!(to in before)) assert.ok(Math.abs(begins[to]) > .98, `${to} is there at once, at ${begins[to]}`);
      assert.deepEqual([asks, wide], [SUBJECTS.find(({ subject }) => subject === to).asks, 1280]);
      last = to;
    }
    await over(last);
  });

  // All pictures are drawn on one canvas: the one that goes out keeps it until it is gone, and who comes back to it finds it there.
  check('the 3D stays in the box that slides out, and is there again for who goes back at once', { three: true, viewport: SMALL, reducedMotion: 'reduce' }, async (page) => {
    const [first, second] = SUBJECTS.map(({ subject }) => subject), press = (subject) => page.evaluate((subject) => { document.querySelector(`.subjects [data-subject=${subject}]`).click(); }, subject), look = () => page.locator('.hero-card').screenshot(), stop = () => page.evaluate(() => { window.moves = document.getAnimations(); for (const one of window.moves) { one.pause(); one.currentTime = 0; } });
    const finish = () => page.evaluate(() => { for (const one of window.moves) one.finish(); });
    await drawn(page, first);
    const line = boxOf(page, first).locator('.seam-range'), rest = await rests(line);
    for (const back of [first, null]) {
      const before = await look();
      await press(second);
      await stop();
      await boxOf(page, second).locator('.hero-stage').waitFor({ state: 'attached' }); // its picture is being made
      await page.waitForTimeout(300);
      const [a, b] = await Promise.all([before, await look()].map((one) => sharp(one).removeAlpha().raw().toBuffer())); // but for the edge between the two
      assert.ok(a.filter((v, i) => Math.abs(v - b[i]) > 24).length < a.length / 100, `${first} looks other as soon as ${second} is on its way`);
      if (back) await press(back); else await finish();
      if (back) { await stop(); await finish(); }
      await drawn(page, back ?? second);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('canvas')].map((one) => one.closest('.hero-frame').dataset.of)), [back ?? second]);
      assert.equal(await page.locator('.hero-stage').count(), 1);
      if (back) assert.equal(await rests(line), rest);
    }
  });

  // One subject after the other, as they stand in the row.
  const quiet = { three: true, reducedMotion: 'reduce' };
  async function each(page, t, press, run) {
    for (const { subject, asks } of SUBJECTS) {
      await t.test(subject, async () => {
        await press(page.locator(`.subjects [data-subject=${subject}]`));
        await drawn(page, subject);
        await said(page, asks);
        const box = boxOf(page, subject), line = box.locator('.seam-range'), from = await rests(line), grip = await box.locator('.seam i').boundingBox();
        assert.ok(from > 10 && from < 90, `the line stands at ${from}`);
        await run({ subject, box, line, from, x: grip.x + grip.width / 2, y: grip.y + grip.height / 2, names: box.locator('.names button:visible') });
      });
    }
  }

  check('on a computer the line goes with the mouse and the arrow keys, and the keyboard goes up to a part and back', { ...quiet, viewport: { width: 720, height: 700 } }, (page, t) => each(page, t, (tab) => tab.click(), async ({ subject, box, line, from, x, y, names }) => {
    assert.equal(await page.locator('.taken [data-fact=ask]').innerText(), LESSONS[subject].ask, 'the lesson goes along');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 60, y);
    await page.mouse.move(x - 180, y);
    await page.mouse.up();
    const to = Number(await line.inputValue());
    assert.ok(Math.abs(from - to - 18000 / (await box.boundingBox()).width) < 3, `the line went from ${from} to ${to}`);
    await line.focus();
    for (const [key, at] of [['ArrowRight', to + 1], ['End', 100], ['Home', 0]]) {
      await page.keyboard.press(key);
      assert.equal(Number(await line.inputValue()), at, key);
      if (key === 'End') assert.equal(await names.count(), 0, 'on the page of the textbook there is nothing to go to');
    }
    for (const [side, at] of [['.seam-solid', from], ['.seam-page', 100], ['.seam-page', from], ['.seam-solid', 0]]) {
      await box.locator(side).click();
      assert.equal(await rests(line, 101), at, `after a press on ${side}`);
      assert.equal(await box.locator('.hero-stage.near').count(), 0, 'it is not meant for what lies under it');
    }
    const has = (one) => one.evaluate((el) => el === document.activeElement);
    await visit(box, names.first(), (name) => name.press('Enter'), () => page.keyboard.press('Enter'));
    assert.ok(await has(names.first()), 'the keyboard is back at the name it came from');

    const act = box.locator('.tell button'), words = box.locator('.steps p'), next = box.locator('.next'), all = await names.allInnerTexts(), heard = [];
    await act.press('Enter');
    for (const key of [null, 'ArrowRight', 'Enter', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft']) { // at the first step there is no way back
      if (key) await page.keyboard.press(key);
      heard.push(await words.innerText());
      assert.ok(await has(next), `the keyboard is not at the way on after ${key}`);
    }
    assert.ok(new Set(heard.slice(0, 3)).size === 3 && heard[3] === heard[1] && heard[4] === heard[0] && heard[5] === heard[0], `it says ${heard.join(' | ')}`);
    if (subject === SUBJECTS[0].subject) while (await next.getAttribute('aria-label') === 'Next') await page.keyboard.press('Enter'); // once all the way, and out of it with the last press
    await page.keyboard.press(subject === SUBJECTS[0].subject ? 'Enter' : 'Escape');
    await there(box);
    assert.deepEqual(await names.allInnerTexts(), all, 'back from the story');
    assert.ok(await has(act), 'the keyboard is back at the button of the story');
  }));

  check('on a phone the line goes with a finger, and a tap on a name goes up to its part', { ...quiet, ...PHONE, viewport: SMALL }, async (page, t, context) => {
    const finger = await context.newCDPSession(page);
    await each(page, t, (tab) => tab.tap(), async ({ box, line, from, x, y, names }) => {
      const touch = (type, by) => finger.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x - by, y }] });
      await touch('touchStart', 0);
      for (const by of [20, 50, 90, 90, 90]) { // and rests, or the browser takes the next tap for the end of a flick
        await touch('touchMove', by);
        await page.evaluate(frame);
      }
      await touch('touchEnd', 0);
      assert.ok(Number(await line.inputValue()) < from - 15, `the line went from ${from} to ${await line.inputValue()}`);

      const many = await names.count();
      assert.ok(many > 1, 'there are names in the picture');
      for (let i = 0; i < many; i++) await visit(box, names.nth(i), (name) => name.tap(), () => box.getByRole('button', { name: 'Whole picture' }).tap());

      const words = box.locator('.steps p'), next = box.locator('.next'), all = await names.allInnerTexts(), heard = [];
      await box.locator('.tell button').tap();
      heard.push(await words.innerText());
      while (await next.getAttribute('aria-label') === 'Next' && heard.length < 40) {
        await next.tap();
        heard.push(await words.innerText());
      }
      assert.ok(heard.length > 2 && new Set(heard).size === heard.length && heard.every(Boolean), `step by step it says ${heard.join(' | ')}`);
      await box.getByRole('button', { name: 'Back', exact: true }).tap();
      assert.equal(await words.innerText(), heard.at(-2));
      for (let i = 0; i < 2; i++) await next.tap();
      await there(box);
      assert.deepEqual(await names.allInnerTexts(), all, 'back from the story');
    });
  });

  check('the line comes in by itself, one flies up to a part and back, and a story waits at each step', { three: true, viewport: SMALL }, async (page) => {
    const [{ subject, asks }] = SUBJECTS, box = boxOf(page, subject), names = box.locator('.names button:visible'), words = box.locator('.steps p');
    await drawn(page, subject);
    await said(page, asks);
    const at = await rests(box.locator('.seam-range'));
    assert.ok(at > 10 && at < 90, `the line came to ${at}`);
    await visit(box, names.first(), (name) => name.click(), () => page.keyboard.press('Escape'));
    await box.locator('.tell button').click();
    const says = await words.innerText(), canvas = box.locator('canvas');
    await canvas.evaluate((canvas) => new Promise((done) => { // until it hasn't been drawn for so long that it waits
      const draw = canvas.getContext('webgl2'), clear = draw.clear; let since = performance.now();
      draw.clear = (...all) => { since = performance.now(); clear.apply(draw, all); };
      requestAnimationFrame(function look() { if (performance.now() - since > 1500) { draw.clear = clear; done(); } else requestAnimationFrame(look); });
    }));
    assert.equal(await words.innerText(), says, 'it goes on by itself');
    await box.getByRole('button', { name: 'Next' }).click();
    assert.notEqual(await words.innerText(), says);
    await page.keyboard.press('Escape');
    await names.first().waitFor();
  });
};

// ---------- The lessons ----------

const afresh = async (page, path = '') => { await page.goto('about:blank'); await page.goto(`${site.address}${path}`); }; // a reload would go back to where the page stood
const running = (page) => page.locator('.lesson iframe:visible').contentFrame();
const START = 'Start the lesson', LOADS = 'Loading the lesson…', LOST = 'It did not load. Try again';
const goTo = (page, step) => running(page).locator(`nav button[aria-label^="${step}"]`).first().click(); // by its number
// The lesson takes two presses as close as a double click for one. So a hand here waits as long as one does.
const HAND = 450, hands = new WeakMap(), hand = async (page) => { const left = HAND - (performance.now() - (hands.get(page) ?? 0)); if (left > 0) await new Promise((done) => setTimeout(done, left)); hands.set(page, performance.now()); };
const LISTS = ['Key points', 'Sources'], list = (page, name) => running(page).locator('summary', { hasText: name }), isOpen = (one) => one.evaluate((line) => line.parentElement.open); // the long ones, on the last card

// Presses the first of these in the open step that can be used, where the mouse finds it, with the page scrolled so that it stands at a height of the window, or as near to that as it comes: the foot of a card is held at the window's end while the card goes on below. What is there before is marked, so that one can tell what comes up.
async function pressFirst(page, these, high) {
  const at = await page.evaluate(async ([these, high]) => {
    const lesson = document.querySelector('.lesson iframe:not([hidden])'), step = lesson.contentDocument.querySelector('.step[data-state=now]');
    const one = [...step.querySelectorAll(these)].find((each) => each.checkVisibility() && !each.matches(':disabled, [aria-disabled=true]'));
    if (!one) return null;
    for (const part of step.querySelectorAll('h2, .q')) part.dataset.old = '';
    const middle = () => { const { left, top } = lesson.getBoundingClientRect(), its = one.getBoundingClientRect(); return [left + its.left + its.width / 2, top + its.top + its.height / 2]; };
    for (let tries = 0; tries < 5 && Math.abs(middle()[1] - high) > 2; tries++) {
      scrollBy({ top: middle()[1] - high, behavior: 'instant' });
      await new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });
    }
    return middle();
  }, [these, high]);
  if (at) { await hand(page); await page.mouse.click(...at); hands.set(page, performance.now()); }
  return Boolean(at);
}

// In the page: where it stands, once it hasn't moved for so many frames.
const stands = (frames) => new Promise((done) => {
  let was, still = 0;
  requestAnimationFrame(function look() {
    [still, was] = [scrollY === was ? still + 1 : 0, scrollY];
    if (still < frames) requestAnimationFrame(look);
    else done(was);
  });
});

// What has come up since; whether all of it is in sight, or its top right under the bar where the window is too low for it; and how much more than the lesson needs its frame has under it: up to 31 px, for 3 always stay free, and it ends on a line of the sheet, which stand 28 px apart (`fit` in show.js).
async function cameUp(page, what) {
  await page.evaluate(stands, 3);
  return page.evaluate(([what, least]) => {
    const lesson = document.querySelector('.lesson iframe:not([hidden])'), main = lesson.contentDocument.querySelector('main'), step = main.querySelector('.step[data-state=now]');
    const part = [...step.querySelectorAll(what)].find((each) => !('old' in each.dataset));
    if (!part) return null;
    const { top } = lesson.getBoundingClientRect(), its = part.getBoundingClientRect(), from = Math.round(top + its.top), to = Math.round(top + its.bottom), under = document.querySelector('.top').offsetHeight;
    return { step: step.id, words: part.innerText.replace(/\s+/g, ' ').slice(0, 50), from, to, whole: from >= under && (to <= innerHeight || from <= under + 14), spare: lesson.clientHeight > least ? lesson.clientHeight - main.offsetHeight : 0 };
  }, [what, LEAST]);
}

// What a lesson says, by the name of its file
const wordsOf = async (name) => { const said = await read(`lessons/${name}-words.js`); return JSON.parse(said.slice(said.indexOf('{'), said.lastIndexOf('}') + 1)); };
const stepsIn = ({ lesson }) => lesson.blocks.filter(({ step }) => step !== false); // a drawing that stands inside a step is a block, and no step of its own
const stepsOf = async (subject) => stepsIn(await wordsOf(LESSONS[subject].page.match(/(\w+)\.html$/)[1]));
const questionsOf = (one) => (one && typeof one === 'object' ? [...('q' in one ? [one] : []), ...Object.values(one).flatMap(questionsOf)] : []); // all of them, wherever they stand, in their order
const picks = (block) => ['choice', 'predict'].includes(block.questions?.[0].kind); // it opens with a question that has answers to pick from

// Marks that people hardly use when they talk to a friend: a long dash, a short one between words, a semicolon, a colon. Two sentences are easier to follow. What stays: a hyphen in a word, a minus sign, years as 1914–1918, and a colon with no space after it, as in 10:30.
const MARK = /—|–(?!\d)|(?<!\d)–|(?<!\S)--?(?!\S)|;|:(?![^\s”’"'])/;
const plain = (text) => text.replace(/&amp;/g, '&').replace(/&(lt|gt|quot|nbsp|#\d+);/g, ' ');
// The texts in quotes of a script, without its notes. What a script puts into a text, a number or a name, is an 8 here, and what stands in quotes in there is a text too.
const TOKEN = /\/\/.*|\/\*[^]*?\*\/|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|(?<=[(,=:[!&|?{};>]\s*)\/(?:[^/\\[\n]|\\.|\[(?:[^\]\\\n]|\\.)*\])+\/|[`{}]/g;
function quoted(script) {
  const texts = [];
  const code = (from) => { // up to the bracket that closes it
    for (let open = 0, at = from; ;) {
      TOKEN.lastIndex = at; const token = TOKEN.exec(script); if (!token) return script.length;
      const [one] = token; at = TOKEN.lastIndex;
      if (one === '`') at = template(at); else if (one === '{') open++; else if (one === '}') { if (!open--) return at; } else if (/^['"]/.test(one)) texts.push(one.slice(1, -1));
    }
  };
  const template = (at) => {
    let text = '';
    for (; script[at] !== '`' && at < script.length;) if (script[at] === '\\') { text += script.slice(at, at + 2); at += 2; } else if (script.startsWith('${', at)) { text += '8'; at = code(at + 2); } else text += script[at++];
    texts.push(text); return at + 1;
  };
  code(0); return texts;
}
// In a lesson and in a picture: addresses and names of files, the title a source has, who took a photo, and a program with its answer.
const NOT_OURS = (key, part) => ['url', 'page', 'src', 'file', 'author', 'license', 'licenseUrl', 'd'].includes(key) || (key === 'title' && 'url' in part) || (part.type === 'code' && ['code', 'solution'].includes(key));
const scripts = async (folder = '') => (await Promise.all((await readdir(join(SITE, folder), { withFileTypes: true })).filter(({ name }) => !['tools', 'vendor'].includes(name) && !name.startsWith('.')).map((one) => (one.isDirectory() ? scripts(`${folder}${one.name}/`) : one.name.endsWith('.js') ? [folder + one.name] : [])))).flat();

const lessons = () => {
  for (const [subject, one] of Object.entries(LESSONS)) {
    const name = one.page.match(/^lessons\/(\w+)\.html$/)[1];

    it(`what the page says about the ${name} lesson is so`, async () => {
      const { lesson, media } = await wordsOf(name);
      assert.deepEqual([one.title, one.goal, one.steps], [lesson.topic, lesson.goal, stepsIn({ lesson }).length]);
      const [, small, picture] = html.match(/<a class="first".*?<source [^>]*?(width="\d+" height="\d+")>.*?<img [^>]*?(width="\d+" height="\d+")/s);
      for (const [file, size] of [[one.picture, picture], [one.small, small]]) { const { width, height } = await sharp(join(SITE, file)).metadata(); assert.equal(`width="${width}" height="${height}"`, size, `the place index.html keeps for ${file}`); }
      const credits = await read('lessons/photos.txt'), photos = Object.values(media).filter((photo) => photo?.src);
      for (const { src, page, license } of photos) assert.match(credits.split('\n\n').find((one) => one.startsWith(`${src}\n`) && one.includes(page) && one.includes(license)) ?? '', /Public domain|creativecommons\.org\/(licenses\/by|publicdomain\/zero)/, `no credit for ${src}`);
    });

    check(`the ${name} lesson opens on a page of its own, light, and says the same`, { path: one.page, colorScheme: 'dark' }, async (page) => {
      const [, steps, minutes] = (await page.locator('#cell-goal .plan-h').innerText()).match(/(\d+) steps · about (\d+) min/);
      assert.deepEqual([Number(steps), Number(minutes)], [one.steps, one.minutes]);
      const [red] = await page.evaluate(() => getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g).map(Number));
      assert.ok(red > 200 || red < 1.01 && red > .9, `its paper is dark: ${red}`);
      assert.equal(await page.locator('.around').getByRole('link', { name: 'Get Visualize' }).evaluate((a) => a.href), `${site.address}#install`);
      const photo = page.locator('.photo img').first();
      if (await photo.count()) assert.ok(await photo.evaluate(async (img) => { await img.decode(); return img.naturalWidth > 300; }));
    });
  }

  it('the sources of each lesson count from 1 without a gap, and what refers to one finds it', async () => {
    for (const { page: path, title } of Object.values(LESSONS)) {
      const { brief, lesson } = await wordsOf(path.match(/(\w+)\.html$/)[1]), ids = brief.sources.map(({ id }) => id);
      assert.deepEqual(ids, ids.map((_, i) => i + 1), title);
      const used = (part) => (part && typeof part === 'object' ? [...(Array.isArray(part.sources) ? part.sources : []), ...Object.values(part).flatMap(used)] : []);
      assert.deepEqual(used(lesson).filter((id) => !ids.includes(id)), [], title);
    }
  });

  check('nothing of a lesson is asked for before someone starts it', {}, async (page) => {
    const asked = new Set();
    page.on('request', (request) => asked.add(new URL(request.url()).pathname));
    await page.reload();
    await through(page);
    await page.waitForFunction(() => document.querySelector('.lesson img').complete);
    assert.deepEqual([...asked].filter((path) => path.startsWith('/lessons/')).sort(), ['/lessons/cell.webp', '/lessons/lessons.js', '/lessons/show.js']);
  });

  check('where “What it does” leads, a way to start is in sight', { path: '#what' }, async (page) => {
    for (const [width, height] of [[1440, 900], [1280, 720], [1180, 820], [1024, 768]]) {
      await page.setViewportSize({ width, height });
      await afresh(page, '#what');
      await page.waitForFunction((words) => [...document.querySelectorAll('.cue, .go .btn')].some((one) => { const { top, bottom } = one.getBoundingClientRect(); return one.innerText === words && top > 61 && bottom < innerHeight; }), START);
    }
  });

  check('the button in the first drawing starts the lesson about the same, whichever was picked, and goes to it when it runs', {}, async (page) => {
    const from = page.locator('.drawing .cue');
    await page.locator('.which [data-lesson=maths]').click();
    for (let i = 0; i < 2; i++) {
      await from.click();
      await running(page).locator('.step[data-state=now] h2').waitFor();
      assert.deepEqual([await page.locator('.which [aria-pressed=true]').getAttribute('data-lesson'), await page.locator('.lesson iframe').count()], ['biology', 1]);
      await page.waitForFunction(() => { const { top, bottom } = document.querySelector('.lesson').getBoundingClientRect(); return top > 61 && top < 160 && bottom > 400; });
    }
  });

  check('on a phone it goes to the page of that lesson', PHONE, async (page) => {
    await page.locator('.drawing .cue').tap();
    await page.waitForURL(`**/${LESSONS.biology.page}#go`);
  });

  check('the row under the first picture brings its lesson along', { loses: true }, async (page) => {
    await page.route('**/hero/scenes/**', (route) => route.abort()); // the drawings, which this does without
    for (const { subject } of SUBJECTS.toReversed()) {
      await page.locator(`.subjects [data-subject=${subject}]`).dispatchEvent('click'); // the row itself shows once a drawing is there
      assert.deepEqual([await page.locator('[data-fact=ask]').textContent(), await page.locator('.which [aria-pressed=true]').getAttribute('data-lesson'), await page.locator('.go .btn').getAttribute('href'), await page.locator('.tests').getAttribute('href'), await page.locator('.lesson img').getAttribute('src')], [LESSONS[subject].ask, subject, `${LESSONS[subject].page}#go`, `${LESSONS[subject].page}#test`, LESSONS[subject].picture]);
    }
    assert.equal(await page.locator('.lesson img').getAttribute('alt'), html.match(/<a class="first".*?<img [^>]*?alt="([^"]+)"/s)[1], 'back at the first, its picture is called what index.html calls it');
  });

  check('while a lesson loads its picture stays, the page says so, and who has gone on is left alone', {}, async (page) => {
    let held, come;
    await page.route('**/lessons/lesson.js', async (route) => { await held; await route.continue(); });
    const field = page.getByLabel('Teach me'), words = 'why the sky is blue at noon', hold = () => { held = new Promise((done) => { come = done; }); };
    const keyboard = () => page.evaluate(() => [document.activeElement.id || document.activeElement.localName, document.querySelector('.lesson iframe').contentDocument.activeElement.localName]);
    for (const [goesOn, width, height] of [[false, 1280, 800], [true, 1280, 800], [false, 768, 1024], [true, 768, 1024]]) {
      hold();
      await page.setViewportSize({ width, height });
      await afresh(page);
      await page.locator('.go .btn').click();
      await page.locator('.go .btn').click();
      await page.waitForFunction(() => document.querySelector('.lesson iframe').contentDocument.querySelector('#msg')?.checkVisibility());
      assert.deepEqual([await page.locator('.lesson .cue').innerText(), await page.locator('.go .btn').innerText(), await page.locator('#heard').textContent(), await page.locator('.lesson iframe').count()], [LOADS, LOADS, LOADS, 1]);
      assert.ok(await page.evaluate(() => { const { left, top, width } = document.querySelector('.lesson').getBoundingClientRect(); return document.elementFromPoint(left + width / 2, top + 200).closest('.first img'); }), 'its picture is still there');
      await page.evaluate(() => { document.documentElement.style.overflowAnchor = 'none'; }); // not every browser keeps the place by itself
      if (goesOn) {
        await field.fill('');
        await page.keyboard.type(words.slice(0, 9));
      }
      const watched = goesOn ? field : page.locator('.lesson');
      await page.evaluate(stands, 6);
      const { y } = await watched.boundingBox();
      come();
      await page.locator('.own').waitFor();
      assert.deepEqual(await keyboard(), goesOn ? ['topic', 'body'] : ['iframe', 'h2']);
      if (goesOn) {
        await page.keyboard.type(words.slice(9));
        assert.equal(await field.inputValue(), words);
      }
      await page.evaluate(stands, 6);
      assert.equal((await watched.boundingBox()).y, y, 'what one looks at stays where it is');
      assert.equal(await page.locator('.first').isVisible(), false);
    }
    hold();
    await afresh(page);
    await page.locator('.go .btn').click();
    await page.locator('.which button').last().click();
    assert.deepEqual([await page.locator('.lesson iframe').count(), await page.locator('.lesson .cue').innerText()], [0, START], 'another picked meanwhile');
  });

  check('a lesson that does not come says so, and can be tried again', { loses: true }, async (page) => {
    for (const file of ['cell.html', 'cell-words.js', 'lesson.js']) {
      await page.route(`**/lessons/${file}`, (route) => route.abort());
      await afresh(page);
      await page.locator('.go .btn').click();
      const says = page.locator('.cue', { hasText: LOST });
      await says.waitFor();
      assert.deepEqual([await page.locator('.lesson iframe').count(), await page.locator('.go').isVisible(), await page.locator('#heard').textContent()], [0, true, LOST], file);
      await page.unroute(`**/lessons/${file}`);
      await says.click();
      await running(page).locator('.step[data-state=now] h2').waitFor();
    }
  });

  check('a page of its own says the same of its lesson', { path: LESSONS.biology.page, loses: true }, async (page) => {
    let fail;
    const held = new Promise((done) => { fail = done; });
    await page.route('**/lessons/lesson.js', async (route) => { await held; await route.abort(); });
    await page.reload({ waitUntil: 'commit' });
    await page.locator('#msg').waitFor();
    assert.match(await page.locator('body').innerText(), new RegExp(`made by Visualize\\.\\s+Get Visualize\\s+${LOADS}$`));
    fail();
    await page.getByText('This lesson did not load.').waitFor();
    assert.equal(await page.getByText(LOADS).isVisible(), false);
    await page.unroute('**/lessons/lesson.js');
    await page.getByRole('link', { name: 'Try again' }).click();
    await page.locator('#cell-goal .plan-h').waitFor();
    assert.equal(await page.getByText('did not load').isVisible(), false);
  });

  check('on a page of its own the bar is on top and as dark as the lesson, there is one scroll bar, and the way on is in sight, wide, narrow and low', { path: LESSONS.biology.page, reducedMotion: 'reduce' }, async (page) => {
    for (const look of ['paper', 'dark']) for (const [width, height] of [[1866, 860], [1280, 800], [1024, 768], [390, 844], [1280, 480]]) {
      const where = `${look}, ${width}x${height}`;
      await page.setViewportSize({ width, height });
      await page.evaluate((look) => localStorage.setItem('learn-settings', JSON.stringify({ look })), look);
      await afresh(page, `${LESSONS.biology.page}#go`);
      for (let n = 1; n <= LESSONS.biology.steps; n++) {
        await page.locator('.step[data-state=now] h2').waitFor();
        await page.evaluate(frame);
        const { bar, lesson, wide, scrolls, foot, dark } = await page.evaluate(() => {
          const box = (one) => one.getBoundingClientRect(), root = document.documentElement, around = document.querySelector('.around'), main = document.querySelector('.step[data-state=now] .acts :is([data-primary], button:not([hidden]))'), { x, y, width, height, bottom } = box(main);
          return {
            bar: [box(around).left, box(around).top + scrollY, box(around).right], lesson: box(document.querySelector('main')).top >= box(around).bottom, wide: [root.clientWidth, root.scrollWidth],
            scrolls: [...document.body.querySelectorAll('*')].filter((one) => /auto|scroll/.test(getComputedStyle(one).overflowY) && one.checkVisibility() && one.scrollHeight > one.clientHeight + 1).map((one) => one.className),
            foot: bottom <= innerHeight && main.contains(document.elementFromPoint(x + width / 2, y + height / 2)), dark: [around, root].map((one) => getComputedStyle(one).color.match(/\d+/g).slice(0, 3).every((part) => part > 128)),
          };
        });
        assert.deepEqual({ bar, lesson, scrolls, foot, dark: dark[0] }, { bar: [0, 0, wide[0]], lesson: true, scrolls: [], foot: true, dark: look === 'dark' }, `step ${n}, ${where}`);
        assert.equal(wide[1], wide[0], `step ${n}, ${where}: it is wider than the window`);
        await page.keyboard.press('Alt+ArrowRight');
      }
    }
  });

  check('without scripts a lesson’s own page says what it needs', { path: LESSONS.biology.page, javaScriptEnabled: false }, async (page) => {
    assert.match(await page.locator('body').innerText(), /^Visualize\s+A real lesson[^]*This lesson did not load\. It needs scripts, and a connection\. Try again Back to the page$/);
  });

  for (const [subject, { title }] of Object.entries(LESSONS)) {
    check(`in “${title}” each step, question and answer comes up whole, wherever its button was`, { viewport: { width: 1280, height: 720 } }, async (page) => {
      await page.locator(`.which [data-lesson=${subject}]`).click();
      await page.locator('.go .btn').click();
      await running(page).locator('.step[data-state=now] h2').waitFor();
      const highs = [120, 610, 300, 680, 480], end = subject === SUBJECTS[0].subject ? /recap$/ : /(review|recap)$/, main = '.acts [data-primary]', wrong = new Set(), look = async (came) => {
        if (!came.whole || came.spare > 31) wrong.add(came);
        for (const words of await running(page).locator('body').evaluate((body) => body.innerText.match(/.*(?:\bAsk\b|\bClaude\b|\btutor\b|\bchat\b|new tab|More practice|More problems|Practise more|own words).*/g) ?? [])) wrong.add(`needs a chat: ${words}`); // there is none here
      };
      let came = await cameUp(page, 'h2');
      for (let n = 0; !end.test(came.step); n++) { // the first one to its last card, the others until what was missed comes back
        assert.ok(n < 99, `it does not get on from “${came.words}”`);
        await look(came);
        const high = highs[n % highs.length];
        if (n % 2 && await pressFirst(page, '.opt:has(:enabled)', high) && await pressFirst(page, main, high)) await look(await cameUp(page, '.band')); // every other one is answered, the rest are skipped
        assert.ok(await pressFirst(page, main, high) || await pressFirst(page, '.acts button', high), `nothing leads on from “${came.words}”`);
        came = await cameUp(page, 'h2, .q') ?? came;
      }
      await look(came);
      assert.deepEqual([...wrong], []);
    });
  }

  check('in a low window the row “How sure?” and the next part of a picture come up in sight too', { viewport: { width: 1366, height: 650 } }, async (page, t) => {
    await page.locator('.go .btn').click();
    await running(page).locator('.step[data-state=now] h2').waitFor();
    const asks = (await stepsOf(SUBJECTS[0].subject)).findIndex(picks) + 1;
    assert.ok(asks, 'no question of it has answers to pick from');
    await goTo(page, `Step ${asks},`);
    assert.ok(await pressFirst(page, '.opt:has(:enabled)', 480));
    const sure = await cameUp(page, '.sure');
    assert.ok(sure?.whole, `“How sure?” stands at ${sure?.from} to ${sure?.to}`);
    let walked = 0;
    for (const { subject } of SUBJECTS) for (const [i, { type }] of (await stepsOf(subject)).entries()) { // each picture that is told part by part, in any of them
      if (type !== 'steps') continue;
      await page.locator(`.which [data-lesson=${subject}]`).click();
      if (await page.locator('.go').isVisible()) await page.locator('.go .btn').click();
      await running(page).locator('.step[data-state=now] h2').waitFor();
      await goTo(page, `Step ${i + 1},`);
      const next = '.step[data-state=now] .acts [data-primary]', leads = () => running(page).locator(next).innerText();
      await running(page).locator('.step[data-state=now] [aria-current=step]').waitFor();
      for (let was = ''; /^Next/.test(await leads()); walked++) {
        assert.ok(await pressFirst(page, '.acts [data-primary]', 300));
        const part = await cameUp(page, '[aria-current=step]');
        assert.ok(part.whole && part.words !== was, `“${part.words}” stands at ${part.from} to ${part.to}`);
        was = part.words;
      }
    }
    if (!walked) t.diagnostic('none of the lessons tells a picture part by part');
  });

  check('each one starts in its frame at its first step, goes on to the next, and is still there after another', { reducedMotion: 'reduce' }, async (page) => {
    const which = page.locator('.which'), box = page.locator('.lesson');
    assert.equal(await which.getByRole('button').count(), Object.keys(LESSONS).length);
    for (const [subject, one] of Object.entries(LESSONS)) {
      await which.locator(`[data-lesson=${subject}]`).click();
      assert.equal(await page.locator('[data-fact=ask]').innerText(), one.ask);
      await page.locator('.go .btn').click();
      const frame = box.locator('iframe:visible').contentFrame(), title = frame.locator('.step[data-state=now] h2');
      await title.waitFor();
      const first = await title.innerText();
      await page.waitForFunction(() => { const inside = document.activeElement.contentDocument?.activeElement.getBoundingClientRect(), { top } = document.activeElement.getBoundingClientRect(); return inside && inside.top + top > 61 && inside.bottom + top < innerHeight; });
      assert.ok(await page.locator('.own').isVisible() && !await page.locator('.go').isVisible());
      for (const [i] of (await stepsOf(subject)).entries()) {
        await goTo(page, `Step ${i + 1},`);
        await frame.locator(`.step[data-state=now] .acts [data-primary]`).waitFor();
        await page.evaluate(stands, 3);
        const [scrolls, tall, lesson] = await box.locator('iframe:visible').evaluate((e) => { const { scrollHeight, scrollWidth } = e.contentDocument.documentElement; return [scrollHeight > e.clientHeight || scrollWidth > e.clientWidth, e.clientHeight, e.contentDocument.querySelector('main').offsetHeight]; });
        assert.ok(!scrolls && tall <= Math.max(LEAST, lesson + 31), `step ${i + 1} of ${one.title} (“${first}” first) scrolls inside its frame, or the frame is ${tall} high for ${lesson}`);
      }
    }
    await which.getByRole('button').first().click();
    assert.equal(await box.locator('iframe:visible').count(), 1);
    assert.equal(await box.locator('iframe').count(), Object.keys(LESSONS).length, 'the others are kept');
  });

  // The frame, the card that is open in it and its main button, as they stand in the window. `end` is what stands lowest in the lesson: the card, or the way on under it.
  const inWindow = () => {
    const lesson = document.querySelector('.lesson iframe:not([hidden])'), { top, bottom } = lesson.getBoundingClientRect(), step = lesson.contentDocument.querySelector('.step[data-state=now]'), card = step.querySelector(':scope > .cell'), foot = card.querySelector(':scope > .acts');
    const at = (one) => { const its = one.getBoundingClientRect(); return { from: top + its.top, to: top + its.bottom }; }, main = [...foot.querySelectorAll('button')].findLast((one) => one.checkVisibility()), { left, width } = main.getBoundingClientRect(), its = at(main);
    const under = document.elementFromPoint(lesson.getBoundingClientRect().left + left + width / 2, (its.from + its.to) / 2);
    return { frame: { from: top, to: bottom }, card: at(card), end: Math.max(...[...step.children, ...lesson.contentDocument.querySelectorAll('#next')].filter((one) => one.checkVisibility()).map((one) => at(one).to)), foot: at(foot), main: { ...its, seen: under === lesson }, held: foot.matches('.stuck'), focus: document.activeElement === lesson };
  };

  check('the card of each lesson fills its frame from the opening on, and each step opens with its button in sight', { reducedMotion: 'reduce' }, async (page) => {
    let held = 0;
    for (const [width, height] of [[1866, 860], [1280, 800], [1024, 768]]) for (const [subject, { title }] of Object.entries(LESSONS)) {
      await page.setViewportSize({ width, height });
      await afresh(page);
      await page.locator(`.which [data-lesson=${subject}]`).click();
      await page.locator('.go .btn').click();
      await running(page).locator('.step[data-state=now] h2').waitFor();
      const cards = ['Goal', ...(await stepsOf(subject)).map((_, i) => `Step ${i + 1},`), 'Recap'];
      for (const card of cards) {
        await goTo(page, card);
        await page.evaluate(stands, 3);
        const { frame: box, card: its, end, main, foot, held: up } = await page.evaluate(inWindow), where = `${card} of “${title}”, ${width}x${height}`;
        assert.ok(box.to - end <= 20 + 31, `${Math.round(box.to - end)} px of nothing under ${where}`); // the lesson's own margin, and up to the next line of the sheet
        assert.ok(main.seen && main.from > 61 && main.to <= height, `the button of ${where} stands at ${Math.round(main.from)} to ${Math.round(main.to)}`);
        assert.ok(up ? foot.to < its.to - 21 && Math.abs(height - foot.to - 16) < 2 : its.to - foot.to < 30, `the foot of ${where} stands at ${Math.round(foot.to)}, its card ends at ${Math.round(its.to)}`);
        held += up;
      }
    }
    assert.ok(held, 'no card was higher than the window, so nothing was seen of a foot that is held');
  });

  check('the foot of a high card is held at the window’s end, as one that sticks, and lies in its place where the card ends', { reducedMotion: 'reduce', viewport: { width: 1280, height: 600 } }, async (page) => {
    await page.locator('.go .btn').click();
    await running(page).locator('.step[data-state=now] h2').waitFor();
    const blocks = await stepsOf(SUBJECTS[0].subject);
    let n = 0; // the first of its steps that is much higher than this window
    for (let high = 0; high < 700; high = await running(page).locator('.step[data-state=now] > .cell').evaluate((card) => card.offsetHeight)) { assert.ok(n < blocks.length, 'none of its steps is higher than the window'); await goTo(page, `Step ${++n},`); await page.evaluate(stands, 3); }
    const begins = await page.evaluate(() => scrollY + document.querySelector('.lesson').getBoundingClientRect().top), seen = [];
    await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), begins + 900);
    await page.evaluate(frame);
    const last = await page.evaluate(inWindow), rest = last.card.to - last.foot.to; // where it lies by itself, over the end of its card
    assert.ok(!last.held && rest > 0 && rest < 30, `it lies ${rest} over the end of its card`);
    for (let by = -500; by <= 900; by += 50) {
      await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), begins + by);
      await page.evaluate(frame);
      const { card, foot, held } = await page.evaluate(inWindow), own = card.to - rest;
      const place = Math.min(own, Math.max(600 - 16, card.from + 320 + foot.to - foot.from));
      assert.ok(Math.abs(foot.to - place) < 3 && held === place < own, `with the card at ${Math.round(card.from)} to ${Math.round(card.to)} its foot ends at ${Math.round(foot.to)}, and not at ${Math.round(place)}`);
      seen.push(held);
    }
    assert.deepEqual([...new Set(seen)], [true, false], 'held first, and then in its place');
  });

  check('“Test me first” on the picture of a lesson is a way of its own, to its questions', { reducedMotion: 'reduce' }, async (page, t, context) => {
    const tests = page.locator('.tests'), own = await context.newPage();
    let other = 0;
    for (const [subject, one] of Object.entries(LESSONS)) {
      await afresh(page);
      await page.locator(`.which [data-lesson=${subject}]`).click();
      const box = page.locator('.lesson');
      await box.scrollIntoViewIfNeeded();
      await page.evaluate(stands, 3);
      const spot = await tests.boundingBox(), sheet = await box.boundingBox();
      await hand(page);
      await page.mouse.click(spot.x + spot.width / 2, spot.y + spot.height / 2);
      await running(page).locator('.step[data-state=now] h2').waitFor();
      const leads = async (at) => { await at.locator('.step[data-state=now] h2').waitFor(); const from = await at.locator('.step[data-state=now]').getAttribute('id'), way = at.locator('#next button, .step[data-state=now] .acts button').filter({ hasText: /^\s*Skip/ }).first(); await way.click(); return [from, await at.locator('.step[data-state=now] h2').innerText()]; };
      await hand(page);
      const came = await leads(running(page));
      await own.goto('about:blank');
      await own.goto(site.address + one.page);
      const real = own.getByRole('button', { name: 'Test me first' });
      await real.click();
      await own.waitForTimeout(HAND);
      assert.deepEqual(came, await leads(own.locator('body')), one.title);
      if (came[0] !== await own.locator('.step').nth(1).getAttribute('id') || came[1] !== await own.locator('.step h2').nth(2).innerText()) other++;
      await goTo(page, 'Goal');
      await page.evaluate(stands, 3);
      const button = await running(page).locator('#cell-goal .sec button').boundingBox(), now = await box.boundingBox();
      for (const side of ['x', 'y']) assert.ok(Math.abs(spot[side] - sheet[side] - (button[side] - now[side])) < 3, `the link over the picture of “${one.title}” is ${JSON.stringify([spot, sheet])}, and the button ${JSON.stringify([button, now])}`);
    }
    assert.ok(other, 'in none of them does it lead anywhere else than Start does');
    await own.close();
  });

  // Whoever has gone on down the page stays there, with the keyboard, whatever a lesson is still at.
  const goesOn = async (page) => {
    const line = page.locator('#faq summary').last();
    await line.evaluate((one) => { scrollBy({ top: one.getBoundingClientRect().top - 300, behavior: 'instant' }); one.focus({ preventScroll: true }); });
    await page.evaluate(stands, 6);
    const at = () => line.evaluate((one) => [Math.round(one.getBoundingClientRect().top), document.activeElement === one]);
    const was = await at();
    assert.ok(was[1] && await page.locator('.lesson').evaluate((one) => one.getBoundingClientRect().bottom < 0), 'the lesson is out of sight, and the keyboard elsewhere');
    return async (what) => { await page.evaluate(stands, 20); assert.deepEqual(await at(), was, what); };
  };
  const startsAt = async (page, type) => { // at the first step of its kind, in each lesson that has one
    const found = [];
    for (const subject of Object.keys(LESSONS)) { const at = (await stepsOf(subject)).findIndex((block) => block.type === type); if (at >= 0) found.push(async () => { await afresh(page); await page.locator(`.which [data-lesson=${subject}]`).click(); await page.locator('.go .btn').click(); await running(page).locator('.step[data-state=now] h2').waitFor(); await goTo(page, `Step ${at + 1},`); await page.evaluate(stands, 3); return running(page).locator('.step[data-state=now]'); }); }
    return found;
  };

  check('Python that comes late, or not at all, does not pull back who has gone on down the page', { reducedMotion: 'reduce', loses: true }, async (page, t) => {
    let held, come;
    const lessons = await startsAt(page, 'code');
    if (!lessons.length) t.diagnostic('none of the lessons runs a program');
    for (const comes of [true, false]) for (const begin of lessons) {
      held = new Promise((done) => { come = done; });
      await page.unrouteAll();
      await page.route(PYTHON, async (route) => { await held; await (comes ? route.fulfill(PRINTS_20) : route.abort()); });
      const step = await begin(), guess = step.locator('.code-guess');
      if (await guess.count()) await guess.fill('20');
      await hand(page);
      await step.getByRole('button', { name: /^(Run|Check)/ }).first().click();
      const same = await goesOn(page);
      come();
      await (comes ? step.getByText('20', { exact: true }).last() : step.getByRole('button', { name: 'Try again' })).waitFor();
      await same(comes ? 'Python came' : 'Python did not come');
    }
  });

  check('a run that plays to its end by itself moves nothing, whether one looks on or has gone on', { reducedMotion: 'reduce' }, async (page, t) => {
    await page.clock.install(); // it takes about a minute, which this goes through at once
    const lessons = await startsAt(page, 'algorithm');
    if (!lessons.length) t.diagnostic('none of the lessons shows a run');
    for (const looksOn of [true, false]) for (const begin of lessons) {
      const step = await begin(), quiz = step.locator('.algo-practice');
      await hand(page);
      await step.getByRole('button', { name: 'Play' }).first().click();
      await page.evaluate(stands, 6);
      const top = () => page.locator('.lesson').evaluate((one) => Math.round(one.getBoundingClientRect().top)), was = await top(), same = looksOn ? async (what) => { await page.evaluate(stands, 20); assert.equal(await top(), was, what); } : await goesOn(page);
      assert.equal(await quiz.isVisible(), false);
      await page.clock.runFor(200000);
      await quiz.waitFor();
      await same(looksOn ? 'who looks on' : 'who has gone on');
    }
  });

  // Nothing moves at the end, so the page is there from Play on: the bars at the top of the window, and room for what opens under them.
  check('who looks on at a run to its end has the sorted bars and the question after it in sight, or is told where that is', { reducedMotion: 'reduce' }, async (page, t) => {
    await page.clock.install();
    const lessons = await startsAt(page, 'algorithm');
    if (!lessons.length) t.diagnostic('none of the lessons shows a run');
    for (const [width, height, fits] of [[1866, 860, true], [1440, 900, true], [1280, 800, true], [1536, 730, false], [1366, 600, false]]) for (const begin of lessons) {
      await page.setViewportSize({ width, height });
      const step = await begin(), quiz = step.locator('.algo-practice');
      await step.getByRole('button', { name: 'Play' }).first().click();
      await page.clock.runFor(200000);
      await quiz.waitFor();
      await page.evaluate(stands, 6);
      const { bar, bars, name, question, line, foot, says } = await page.evaluate(() => {
        const frame = document.querySelector('.lesson iframe:not([hidden])'), down = frame.getBoundingClientRect().top, step = frame.contentDocument.querySelector('.step[data-state=now]'), top = (one) => down + step.querySelector(one).getBoundingClientRect().top;
        const sign = frame.contentWindow.getComputedStyle(step.querySelector('.cell > .acts'), '::after').content;
        return { bar: document.querySelector('.top').getBoundingClientRect().bottom, bars: top('.bars'), name: top('h2'), question: top('.algo-practice .q'), line: parseFloat(getComputedStyle(step.querySelector('.algo-practice .q')).lineHeight), foot: top('.cell > .acts'), says: sign === 'none' ? '' : sign };
      });
      const at = `at ${width}x${height}: ${JSON.stringify({ bar, bars, name, question, foot, says })}`;
      assert.ok(name >= bar && bars < foot, `the name and the bars ${at}`);
      assert.equal(question + line <= foot, fits, `the question ${at}`);
      assert.equal(says, fits ? '' : '"The question is below"', at);
    }
  });

  check('in the low window of a phone a step told line by line opens with its first line in sight', { path: LESSONS.biology.page, viewport: SMALL, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }, async (page, t) => {
    let seen = 0;
    for (const { page: path, title } of Object.values(LESSONS)) {
      const blocks = stepsIn(await wordsOf(path.match(/(\w+)\.html$/)[1]));
      if (!blocks.some(({ type }) => type === 'steps')) continue;
      await afresh(page, `${path}#go`);
      for (const [i, { type }] of blocks.entries()) {
        await page.locator('.step[data-state=now] h2', { hasText: blocks[i].title }).waitFor();
        await page.evaluate(stands, 3);
        const { bar, line, foot, end } = await page.evaluate(() => { const step = document.querySelector('.step[data-state=now]'), line = step.querySelector('[aria-current=step]')?.getBoundingClientRect(); return { end: scrollY + innerHeight >= document.documentElement.scrollHeight - 1, bar: document.querySelector('.around').getBoundingClientRect().bottom, line: line && { from: line.top, one: parseFloat(getComputedStyle(step.querySelector('[aria-current=step]')).lineHeight) }, foot: step.querySelector('.cell > .acts').getBoundingClientRect().top }; });
        if (i) assert.ok(bar <= 0 || end, `the bar is over step ${i + 1} of “${title}”`);
        if (type === 'steps') { assert.ok(line.from > 0 && line.from + line.one <= foot, `line 1 of step ${i + 1} of “${title}” stands at ${line.from}, and the foot at ${foot}`); seen++; }
        await page.keyboard.press('Alt+ArrowRight');
      }
    }
    if (!seen) t.diagnostic('none of the lessons has such a step');
  });

  check('in the low window of a phone a 3D model is in sight with the buttons that show its next pose', { path: LESSONS.biology.page, three: true, viewport: SMALL, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }, async (page, t) => {
    let seen = 0;
    for (const { page: path, title } of Object.values(LESSONS)) {
      const blocks = stepsIn(await wordsOf(path.match(/(\w+)\.html$/)[1]));
      if (!blocks.some(({ type }) => type === 'rig')) continue;
      await afresh(page, `${path}#go`);
      for (const [i, block] of blocks.entries()) {
        const step = page.locator('.step[data-state=now]');
        await step.locator('h2', { hasText: block.title }).waitFor();
        if (block.type === 'rig') {
          await page.evaluate(stands, 3);
          await step.getByRole('button', { name: 'Next pose' }).tap();
          await step.getByText(`Pose 2 of ${block.keyframes.length}`).waitFor();
          const [head, model, buttons, foot] = await page.evaluate(() => ['#head', '.step[data-state=now] .rig-stage', '.step[data-state=now] .rig-poses-acts', '.step[data-state=now] .cell > .acts'].map((one) => { const { top, bottom } = document.querySelector(one).getBoundingClientRect(); return { top, bottom }; }));
          assert.ok(head.bottom <= model.top && model.bottom <= buttons.top && buttons.bottom <= foot.top, `step ${i + 1} of “${title}”: ${JSON.stringify({ head, model, buttons, foot })}`);
          seen++;
        }
        await step.locator('h2').focus(); // a key pressed on a button is that button's
        await page.keyboard.press('Alt+ArrowRight');
      }
    }
    if (!seen) t.diagnostic('none of the lessons has a 3D model');
  });

  check('in its frame nothing of a lesson sticks to an edge, and the names of its steps and its settings come out whole, in sight', { reducedMotion: 'reduce' }, async (page) => {
    for (const [width, height] of [[1866, 860], [1280, 800], [1024, 768], [820, 1180], [1366, 560]]) for (const [subject, { title, steps }] of Object.entries(LESSONS)) {
      const where = `“${title}”, ${width}x${height}`, lesson = running(page), under = 61;
      await page.setViewportSize({ width, height });
      await afresh(page);
      await page.locator(`.which [data-lesson=${subject}]`).click();
      await page.locator('.go .btn').click();
      await lesson.locator('.step[data-state=now] h2').waitFor();
      assert.deepEqual(await lesson.locator('main').evaluate((main) => [...main.querySelectorAll('*')].filter((one) => getComputedStyle(one).position === 'sticky').map((one) => one.className)), [], where);
      const names = lesson.locator('.map-btn'), at = async (one) => { await page.evaluate(stands, 3); const { x, y, width, height } = await one.boundingBox(), box = await page.locator('.lesson').boundingBox(); return { top: y, inside: x >= box.x && x + width <= box.x + box.width && y >= box.y && y + height <= box.y + box.height }; };
      await hand(page);
      await names.click();
      assert.equal(await lesson.locator('#chips .t:visible').count(), steps + 2, where); // the goal, the steps and the recap
      assert.ok((await at(lesson.locator('.ol-box'))).inside, `the names are cut off in ${where}`);
      await names.press('Escape');
      assert.equal(await lesson.locator('#chips .t:visible').count(), 0, where);
      await hand(page);
      await lesson.getByRole('button', { name: 'Settings' }).click();
      const panel = await at(lesson.locator('#settings')), { top } = await at(lesson.locator('#settings-h'));
      assert.ok(panel.inside && top > under && top < height - 60, `the settings in ${where}: ${JSON.stringify([panel, top])}`);
    }
  });

  check('who picks another lesson finds the row where it was, however high the one before', { reducedMotion: 'reduce' }, async (page) => {
    for (const [width, height, plays] of [[1366, 650, true], [820, 1180, true], [390, 844, false]]) {
      await page.setViewportSize({ width, height });
      await afresh(page);
      await page.evaluate(() => { document.documentElement.style.overflowAnchor = 'none'; }); // not every browser keeps the place by itself
      if (plays) {
        await page.locator('.go .btn').click();
        await goTo(page, 'Recap');
        for (const name of LISTS) if (!await isOpen(list(page, name))) await list(page, name).click();
      }
      const highs = [];
      for (const subject of ['chemistry', 'biology', 'maths', 'cs', 'biology', 'chemistry']) {
        const one = page.locator(`.which [data-lesson=${subject}]`);
        await one.scrollIntoViewIfNeeded();
        await page.evaluate(stands, 3);
        const { y } = await one.boundingBox();
        await one.click();
        await page.evaluate(stands, 3);
        assert.equal((await one.boundingBox()).y, y, `${subject} at ${width}x${height}`);
        highs.push((await page.locator('.lesson').boundingBox()).height);
      }
      assert.equal(Math.max(...highs) - Math.min(...highs) > height, plays, `the lessons were ${highs} high`); // more than a window
    }
  });

  check('what is opened and closed again leaves no blank under the lesson, and does not lose who closes it', { reducedMotion: 'reduce' }, async (page) => {
    const high = async () => {
      await page.evaluate(frame);
      return page.evaluate(() => { const lesson = document.querySelector('.lesson iframe:not([hidden])'); return [lesson.clientHeight, lesson.contentDocument.querySelector('main').offsetHeight]; });
    };
    const fits = ([tall, lesson], what) => assert.ok(tall >= lesson && tall <= Math.max(LEAST, lesson + 31), `${what}: the frame is ${tall} high, the lesson ${lesson}`);
    const opensAndCloses = async (one, what) => {
      const its = () => one.evaluate((line) => line.parentElement.offsetHeight), was = await high(), shut = await its();
      await one.click();
      const now = await high();
      assert.ok(await its() > shut + 100, `${what} did not open: ${shut} → ${await its()}`); // the lesson itself may take less than that, from the blank in its card
      fits(now, `${what}, open`);
      await one.click();
      assert.deepEqual(await high(), was, what);
      fits(was, `${what}, closed`);
    };
    for (const [subject, { title }] of Object.entries(LESSONS)) {
      await page.locator(`.which [data-lesson=${subject}]`).click();
      await page.locator('.go .btn').click();
      await goTo(page, 'Recap');
      for (const name of LISTS) {
        if (await isOpen(list(page, name))) await list(page, name).click();
        await opensAndCloses(list(page, name), `${name} of “${title}”`);
      }
      // from the end of it, with the keyboard
      const sources = list(page, 'Sources');
      await sources.press('Enter');
      await page.evaluate(frame);
      await sources.evaluate((one) => { const { top } = frameElement.getBoundingClientRect(); parent.scrollBy({ top: top + one.parentElement.getBoundingClientRect().bottom - 300, behavior: 'instant' }); });
      await page.keyboard.press('Enter');
      await page.evaluate(stands, 3);
      assert.equal(await isOpen(sources), false);
      const { y } = await sources.boundingBox();
      assert.ok(y > 61 && y < 800 - 30, `the sources of “${title}” are closed, at ${y}`);
      // the settings take the place of a step, whichever of the two is higher
      const settings = running(page).getByRole('button', { name: 'Settings' });
      for (const [i] of (await stepsOf(subject)).entries()) {
        await goTo(page, `Step ${i + 1},`);
        await page.evaluate(stands, 3);
        const was = await high();
        fits(was, `step ${i + 1} of “${title}”`);
        await settings.click();
        assert.ok(await running(page).locator('#settings').isVisible());
        fits(await high(), `the settings over step ${i + 1} of “${title}”`);
        await settings.click();
        assert.deepEqual(await high(), was, `step ${i + 1} of “${title}”, after the settings`);
      }
    }
  });

  check('the space bar turns the page from inside a lesson too, and still presses what it is on', { reducedMotion: 'reduce' }, async (page) => {
    await page.locator('.go .btn').click();
    await running(page).locator('.step[data-state=now] h2').waitFor();
    await toView(page, '.lesson', 90); // further down the row “How sure?” would come up after an answer, and move the page as well
    const from = await page.evaluate(stands, 3);
    for (const [key, least, most] of [['Space', 500, 800], ['Space', 1000, 1600], ['Shift+Space', 500, 800], ['Shift+Space', 0, 0]]) {
      await page.keyboard.press(key);
      const by = await page.evaluate(stands, 3) - from;
      assert.ok(by >= least && by <= most, `${key}: the page stands ${by} further down`);
    }
    await goTo(page, `Step ${(await stepsOf(SUBJECTS[0].subject)).findIndex(picks) + 1},`);
    const step = running(page).locator('.step[data-state=now]'), choice = step.locator('.opt input').nth(1), settings = running(page).getByRole('button', { name: 'Settings' });
    for (const [one, says] of [[choice, () => choice.isChecked()], [settings, async () => await settings.getAttribute('aria-expanded') === 'true']]) {
      await one.focus();
      const at = await page.evaluate(stands, 3);
      assert.equal(await says(), false);
      await page.keyboard.press('Space');
      assert.deepEqual([await says(), await page.evaluate(stands, 3)], [true, at]);
    }
  });

  for (const { page: path, title } of Object.values(LESSONS)) {
    if (RUNS.includes(path)) check(`a program runs in “${title}”`, { path: `${path}#go`, reducedMotion: 'reduce' }, async (page) => {
      const step = page.locator('.step[data-state=now]'), guess = step.locator('.code-guess'), blocks = stepsIn(await wordsOf(path.match(/(\w+)\.html$/)[1]));
      await page.locator(`nav button[aria-label^="Step ${blocks.findIndex(({ type }) => type === 'code') + 1},"]`).first().click();
      await step.locator('.code-edit').waitFor();
      if (await guess.count()) await guess.fill('20');
      await step.getByRole('button', { name: /^Run/ }).click();
      await step.getByText('20', { exact: true }).last().waitFor();
    });
  }

  check('the whole lesson at once has no scroll bar of its own, its numbers go to their steps, and its own page opens beside it', {}, async (page, t, context) => {
    await page.locator('.go .btn').click();
    await running(page).getByRole('button', { name: 'Settings' }).click();
    await running(page).locator('label', { has: page.locator('input[name=view][value=whole]') }).click();
    await running(page).locator('#settings-done').click();
    await page.waitForFunction((least) => { const { clientHeight, contentDocument } = document.querySelector('.lesson iframe'), steps = [...contentDocument.querySelectorAll('.step')]; return steps.length > 3 && steps.every((step) => step.checkVisibility()) && clientHeight > least && contentDocument.documentElement.scrollHeight <= clientHeight; }, LEAST);
    for (const number of [LESSONS[SUBJECTS[0].subject].steps, 2]) {
      await goTo(page, `Step ${number},`);
      const title = running(page).locator('h2:focus');
      await page.evaluate(stands, 20); // it goes there smoothly
      const { y } = await title.boundingBox();
      assert.ok(y > 61 && y < 200, `the title of step ${number}, “${await title.innerText()}”, is at ${y}`);
    }
    const [tab] = await Promise.all([context.waitForEvent('page'), page.locator('.other').click()]);
    await tab.waitForURL(`**/${LESSONS.biology.page}`);
    assert.ok(await running(page).locator('.nb.whole').isVisible(), 'what one did so far is still there');
  });

  check('on a phone, or in a new tab, it opens on its own page', PHONE, async (page, t, context) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const [tab] = await Promise.all([context.waitForEvent('page'), page.locator('.go .btn').click({ modifiers: ['ControlOrMeta'] })]);
    await tab.waitForURL('**/lessons/cell.html#go');
    await tab.close();
    await page.setViewportSize(PHONE.viewport);
    await page.locator('.which [data-lesson=chemistry]').tap();
    await page.locator('.go .btn').tap();
    await page.waitForURL(`**/${LESSONS.chemistry.page}#go`);
    await page.locator('.step[data-state=now] h2').waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    await page.getByRole('link', { name: 'Get Visualize' }).tap();
    await page.waitForURL(/\/#install$/);
  });
};

// ---------- One's own topic ----------

const ownTopic = () => {
  check('what is picked or written is the line one copies, and the last step of the install box', {}, async (page) => {
    const field = page.getByLabel('Teach me'), line = page.locator('.topic .copy'), last = page.locator('#asked'), picks = page.locator('.plate button');
    assert.equal(await picks.count(), 12);
    for (const pick of await picks.all()) {
      const words = await pick.locator('.says').innerText();
      await pick.click();
      assert.equal(await field.inputValue(), words);
      assert.equal(await copy(page, line), `Teach me ${words}`);
      assert.equal(await last.innerText(), `Teach me ${words}`);
      assert.deepEqual(await page.locator('.plate [aria-pressed=true] .says').allInnerTexts(), [words]);
    }
    const typed = '<img src=x onerror=alert(1)> & “fractions”';
    await field.fill(typed);
    await page.evaluate(() => navigator.clipboard.writeText(' '));
    await field.press('Enter');
    assert.equal(await (await page.waitForFunction(() => navigator.clipboard.readText().then((text) => text !== ' ' && text))).jsonValue(), `Teach me ${typed}`);
    assert.equal(await last.textContent(), `Teach me ${typed}`);
    assert.equal(await page.locator('#asked *').count(), 0, 'what is written is only ever words');
    assert.equal(await page.locator('.plate [aria-pressed=true]').count(), 0);
    assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie, location.search, location.hash]), [0, 0, '', '', ''], 'and kept nowhere');
    const empty = await field.getAttribute('placeholder');
    for (const [written, words] of [['Teach me chess', 'chess'], ['Teach me: chess', 'chess'], [' teach me  to juggle', 'to juggle'], ['teach mechanics', 'teach mechanics'], ['Teach me', empty], ['', empty]]) { // what stands on the empty line is what one copies
      await field.fill(written);
      assert.deepEqual([await last.textContent(), await copy(page, line)], Array(2).fill(`Teach me ${words}`), `for “${written}”`);
    }
  });

  check('a copy button says so for a moment, also to those who can’t see it', {}, async (page) => {
    const button = page.locator('.topic .copy');
    await button.click();
    await button.getByText('Copied').waitFor();
    await page.waitForFunction(() => document.querySelector('[role=status]#heard').textContent === 'Copied');
    await button.getByText('Copy', { exact: true }).waitFor();
  });

  check('copying works where the clipboard is not offered', {
    before: () => {
      window.paste = navigator.clipboard.readText.bind(navigator.clipboard);
      Object.defineProperty(navigator, 'clipboard', { value: undefined });
    },
  }, async (page) => {
    await page.locator('.another .copy').click();
    await page.locator('.another .copied').waitFor();
    assert.equal(await page.evaluate(() => window.paste()), WAYS.code.copies);
  });

  for (const [system, options] of [['Mac or Linux', {}], ['Windows', { userAgent: WINDOWS }]]) {
    check(`every tab shows its way and copies its exact text, on ${system}`, options, async (page) => {
      assert.equal(await page.getByRole('tab').count(), Object.keys(WAYS).length);
      for (const [way, { tab, copies, windows = copies, opens, says, leads }] of Object.entries(WAYS)) {
        const text = system === 'Windows' ? windows : copies, panel = page.getByRole('tabpanel', { name: tab, exact: true });
        await page.getByRole('tab', { name: tab, exact: true }).click();
        assert.deepEqual(await ways(page), [way]);
        assert.deepEqual(await page.locator('[role=tab][aria-selected=true]').allInnerTexts(), [tab]);
        assert.equal(new URL(page.url()).hash, `#install-${way}`);
        assert.ok((await panel.innerText()).includes(says), `${tab} does not say: ${says}`);
        assert.deepEqual(await panel.locator('p a:visible').evaluateAll((links) => links.map(({ href, target, rel }) => [href, target, rel])), leads ? [[leads, '_blank', 'noopener']] : []);
        if (opens) assert.equal(await panel.locator('.btn:visible').getAttribute('href'), opens);
        if (text) assert.equal(await copy(page, panel.locator('.copy:visible')), text);

        // The buttons at the top do the same, and say for which app; Claude Desktop has the main one.
        if (way === 'desktop') continue;
        assert.equal(await page.locator('#tool option:checked').innerText(), tab);
        const there = page.locator('.another > :is(.copy, a):visible'), [verb, href] = opens ? ['Add to', opens] : way === 'web' ? ['Add to', '#install-web'] : [way === 'agent' ? 'Copy message for' : 'Copy command for'];
        assert.equal((await there.innerText()).toLowerCase(), `${verb} ${tab}`.toLowerCase());
        if (href) assert.equal(await there.getAttribute('href'), href);
        else {
          const { width } = await there.boundingBox();
          assert.equal(await copy(page, there), text);
          assert.match(await there.innerText(), way === 'agent' ? /^Copied\. Paste it to your agent$/ : /^Copied\. Paste it in a terminal$/);
          assert.equal((await there.boundingBox()).width, width, 'nothing moves when its words change');
        }
      }
    });
  }

  check('what the button at the top says follows the app, also while it says that it has copied', {}, async (page) => {
    const button = page.locator('.another .copy');
    await button.click();
    await page.waitForFunction(() => document.querySelector('[role=status]#heard').textContent === 'Copied. Paste it in a terminal');
    await page.locator('#tool').selectOption('codex');
    assert.equal(await button.innerText(), 'Copy command for Codex');
    assert.equal(await copy(page, button), WAYS.codex.copies);
    await page.waitForFunction(() => document.querySelector('.another .copy').innerText === 'Copy command for Codex');
  });

  check('on a phone the way in is Claude on the web', PHONE, async (page) => {
    assert.equal(await page.getByRole('link', { name: 'Download for Claude Desktop' }).count(), 0);
    assert.deepEqual(await page.locator('.ways-in').getByRole('link').allInnerTexts(), ['Add it to Claude', 'Other apps']);
    assert.equal(await page.locator('.ways-in :is(button, select):visible').count(), 0);
    await page.locator('#tab-codex').click();
    await page.locator('.ways-in').getByRole('link', { name: 'Add it to Claude' }).click();
    await arrived(page, 'web');

    await page.locator('#tab-code').click(); // the tab with the most buttons
    const small = await page.locator('button:visible, select:visible, summary:visible, .btn:visible, nav a:visible, #topic').evaluateAll((buttons) => buttons.filter((el) => !el.closest('.hero-frame')).map((el) => [el.getBoundingClientRect().height, el.outerHTML.slice(0, 80)]).filter(([height]) => height < 44));
    assert.deepEqual(small, [], 'a finger needs 44 pixels');
  });
};

// ---------- Install ----------

// A link to a way shows its tab, with the heading and the way itself on the screen.
async function arrived(page, way) {
  await opened(page, way);
  await page.waitForFunction((id) => {
    const heading = document.querySelector('#install-t').getBoundingClientRect(), box = document.querySelector(`#${id} .box`).getBoundingClientRect();
    return heading.top > 61 && box.bottom > heading.bottom && box.bottom < innerHeight;
  }, `install-${way}`);
}

const install = () => {
  check('the picker at the top picks the tab', {}, async (page) => {
    for (const way of Object.keys(WAYS).filter((way) => way !== 'desktop')) {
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
        if (way === 'code') assert.equal(await copy(page, page.locator('.another .copy')), WAYS[way][text]);
        assert.equal(await page.locator('.open [data-pick-system][aria-pressed=true]').innerText(), name);
      }
    }
  });

  for (const [screen, options] of [['computer', {}], ['phone', PHONE]]) {
    check(`links to a way, the old ones too, open its tab on a ${screen}`, { ...options, reducedMotion: 'reduce' }, async (page) => {
      for (const [hash, way] of [...Object.entries(OLD_LINKS), ...Object.keys(WAYS).map((way) => [`install-${way}`, way])]) {
        await page.evaluate((to) => {
          scrollTo({ top: 0, behavior: 'instant' });
          location.hash = to;
        }, hash);
        await arrived(page, way);
      }
      await page.goto(`${site.address}?new#install-npx`);
      await arrived(page, 'desktop');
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
    await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(() => document.querySelector('.way.open').contains(document.activeElement)), 'Tab goes on into the open way');
  });
};

// ---------- The pages beside what one can move ----------

// The five places on the way out of the cell: the words of its stop, and how the sentence of the page begins that tells of it.
const PLACES = [
  ['Rough ER building and folding', 'Ribosomes transfer their newly synthesized proteins'],
  ['Small vesicle riding to the Golgi', 'If the phospholipids or modified proteins'],
  ['Golgi sorting and packing', 'The transport vesicles that formed from the ER'],
  ['Full vesicle waiting for a signal', 'Finally, the modified and tagged proteins'],
  ['Membrane the exit', 'While some of these vesicles deposit'],
];
// Where the protein is by now: its place across the drawing, the stop, and the sentence that is marked, if one can see where that begins.
const whereIs = (page) => page.evaluate(() => {
  const all = (what) => [...document.querySelectorAll(what)], short = (el) => el.textContent.replace(/\s+/g, ' ').trim();
  const pane = document.querySelector('.passage').getBoundingClientRect(), grip = document.querySelector('.grip > rect').getBoundingClientRect(), slider = document.querySelector('.drawing input');
  return {
    x: grip.x + grip.width / 2, y: grip.y + grip.height / 2, far: Number(slider.value), told: slider.getAttribute('aria-valuetext').replace(/\s+/g, ' '),
    stops: all('.stops button[aria-current=step]').filter((one) => one.checkVisibility()).map(short),
    lit: all('.passage [data-stop]').filter((one) => getComputedStyle(one).getPropertyValue('--to') === '100%').map(short),
    begins: all('.passage .lit').every((one) => { const { top } = one.getClientRects()[0]; return top > pane.top - 4 && top + 16 < pane.bottom; }),
  };
});
// The stop and the sentence that belong to a place, and no others.
function isAt(place, i, how) {
  assert.deepEqual([place.stops, place.told, place.lit.length], [[PLACES[i][0]], PLACES[i][0], 1], how);
  assert.ok(place.lit[0].startsWith(PLACES[i][1]), `${how}: at “${PLACES[i][0]}” the page marks “${place.lit[0].slice(0, 50)}”`);
}
const toView = (page, what, top = 90) => page.locator(what).first().evaluate((el, top) => scrollTo({ top: el.getBoundingClientRect().top + scrollY - top, behavior: 'instant' }), top);
// A finger, as the browser itself hears of one: so it may also take the finger for one that scrolls.
async function finger(page) {
  const wire = await page.context().newCDPSession(page), send = (type, ...at) => wire.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y]) => ({ x, y })) });
  let last;
  return { down: (x, y) => send('touchStart', last = [x, y]), up: () => send('touchEnd'), async to(x, y, steps = 8) { const from = last; for (let i = 1; i <= steps; i++) { await send('touchMove', last = [from[0] + (x - from[0]) * i / steps, from[1] + (y - from[1]) * i / steps]); await page.evaluate(frame); } } };
}
const still = (page) => page.evaluate(() => new Promise((done) => { let was = scrollY, since = performance.now(); requestAnimationFrame(function look(now) { if (scrollY !== was) [was, since] = [scrollY, now]; if (now - since > 200) done(was); else requestAnimationFrame(look); }); })); // where the page has come to rest

// Pulls it all the way by hand. On the way it passes each place in turn, and its middle stays under the hand.
async function pull(page, hand, wide) {
  await toView(page, '.drawing');
  const from = await whereIs(page), passed = [], { x: left, width } = await page.locator('.drawing').boundingBox();
  isAt(from, 0, 'before anyone touches it');
  await hand.down(from.x, from.y);
  for (let x = from.x; passed.at(-1) !== 4 && x < left + width; x += wide) {
    await hand.to(x, from.y + 6);
    const place = await whereIs(page), i = PLACES.findIndex(([stop]) => stop === place.told);
    assert.ok(Math.abs(place.x - x) < 6 || place.far === 100, `the protein is at ${place.x}, the hand at ${x}`);
    isAt(place, i, 'by hand');
    if (passed.at(-1) !== i) passed.push(i);
  }
  assert.deepEqual(passed, [0, 1, 2, 3, 4], 'the places it came by');
  await hand.to(left + width - 12, from.y);
  await hand.up();
  assert.equal((await whereIs(page)).far, 100);
  await page.locator('.out').waitFor();
}

// The home page asks about a wire of its own accord. Question, answers and reasons came from the lesson on the motor, and were checked there against its sources. That lesson is written anew now and then, so what the page may say stands here: a sentence of it may be left out or cut in two there, but no other word put in.
const bare = (words) => words.toLowerCase().replace(/[^a-z ]/g, '').replace(/ +/g, ' ').trim();
const WIRE = {
  options: ['It is pulled over to the nearer pole', 'It is pushed out sideways, toward neither pole', 'Nothing, because copper is not magnetic'], answer: 1,
  why: ['A magnet does that to iron, but it does not pull at copper. So what is new in this wire? And would a motor keep turning if its wires stuck to a pole?', null, 'A magnet does leave plain copper alone. But now a current runs through it, tiny bits of charge, all on the move. Does the magnet leave those alone, too?'],
  because: 'A magnet pushes a wire that carries current, and it pushes across, not toward a pole. A kite is like that. The wind blows along the ground, and the kite goes up. A current is tiny bits of charge on the move. The magnet pushes them, and they take the wire along.',
  again: {
    options: ['It hangs straight down again', 'It stays out at the side', 'It jumps to one of the poles'], answer: 0,
    why: [null, 'The magnet is still there, but what was it pushing on?', 'Nothing keeps it from going there. But what would pull it? A magnet does not pull at copper.'],
    because: 'No current, no push. The magnet alone does nothing to the copper wire.',
  },
};
const TICK = 1, CROSS = 2; // of so many strokes
// Whether the switch in the wire is open or closed, as one sees it: how far the end of its blade is from the contact it should lie on.
const circuit = (page, within) => page.locator(`${within} .lever`).evaluate((lever) => { const { cx, cy } = lever.querySelector('circle'), [x, y] = lever.querySelector('.blade').getAttribute('d').split('L')[1].split(' ').map(Number), far = Math.hypot(cx.baseVal.value - x, cy.baseVal.value - y); return far > 20 ? 'open' : far < 6 ? 'closed' : `${far} apart`; });
const strokes = (page, what) => page.locator(what).evaluate((path) => (path.getAttribute('d').match(/M/g) ?? []).length);

// The areas one sees, worked out from the shapes in the drawing: from 0 to 6 across, and up to 36
const areas = (page) => page.evaluate(() => ['low', 'high'].map((which) => {
  const across = document.querySelectorAll('.ticks text'), [zero, six] = [across[0], across[6]].map((one) => Number(one.getAttribute('x'))), curve = document.querySelector('.graph .under').getAttribute('d').match(/-?[\d.]+ -?[\d.]+/g).map((at) => at.split(' ').map(Number)), foot = curve[0][1], top = Math.min(...curve.map(([, y]) => y));
  return [...document.querySelector(`.graph .${which}`).getAttribute('d').matchAll(/M([\d.]+) ([\d.]+)V([\d.]+)H([\d.]+)V[\d.]+Z/g)].reduce((all, [, x, y, up, x2]) => all + (x2 - x) * (y - up), 0) / (six - zero) * 6 / (foot - top) * 36;
}));
const under = (n) => (6 / n) ** 3 * (n - 1) * n * (2 * n - 1) / 6, over = (n) => (6 / n) ** 3 * n * (n + 1) * (2 * n + 1) / 6; // the squares from 0 on, added up
const put = (v) => (Number.isInteger(Number(v.toFixed(9))) ? `${Math.round(v)}` : v.toFixed(2));
const sums = (page) => page.locator('.graph .sum').allTextContents();

const theSides = () => {
  for (const [on, options] of Object.entries({ 'a computer': { viewport: { width: 1280, height: 800 } }, 'a phone': PHONE })) {
    const phone = on === 'a phone', calm = { ...options, reducedMotion: 'reduce' };

    check(`on ${on} the protein goes with ${phone ? 'a finger' : 'the mouse'}, and each place has its stop and its sentence`, calm, async (page) => {
      const touch = phone && await finger(page), before = await page.evaluate(() => scrollX);
      await pull(page, phone ? touch : { down: async (x, y) => { await page.mouse.move(x, y); await page.mouse.down(); }, to: (x, y) => page.mouse.move(x, y, { steps: 8 }), up: () => page.mouse.up() }, phone ? 12 : 24);
      assert.equal(await page.evaluate(() => scrollX), before);
      const far = await whereIs(page);
      if (phone) return;
      await page.mouse.move(far.x - 300, far.y, { steps: 4 });
      assert.equal((await whereIs(page)).far, 100, 'it is let go of');
      for (const [i, [, begins]] of PLACES.entries()) { // the stops and the sentences lead there too
        await page.locator('.stops button').nth(i).click();
        isAt(await whereIs(page), i, 'by its stop');
        await page.locator('.passage [data-stop]').filter({ hasText: PLACES[(i + 2) % 5][1] }).click();
        isAt(await whereIs(page), (i + 2) % 5, `by its sentence, ${begins}`);
      }
    });

    check(`on ${on} the protein folds in the rough ER, and from there to the cell’s skin it is always in a vesicle or in the Golgi`, calm, async (page) => {
      const bare = await page.evaluate(() => {
        const slider = document.querySelector('.drawing input'), box = (what) => { const all = [...document.querySelectorAll(what)].map((el) => el.getBoundingClientRect()); return { left: Math.min(...all.map((at) => at.left)), right: Math.max(...all.map((at) => at.right)), top: Math.min(...all.map((at) => at.top)), bottom: Math.max(...all.map((at) => at.bottom)) }; }, found = [];
        const within = (a, b, by = 0) => a.left > b.left + by && a.right < b.right - by && a.top > b.top + by && a.bottom < b.bottom - by, middle = ({ left, right, top, bottom }) => [(left + right) / 2, (top + bottom) / 2];
        let travels = 0; const start = [box('.protein > circle:not([opacity])'), box('.er')]; if (start[0].left < start[1].left || start[0].right > start[1].right) found.push('at the start it sticks out of the rough ER');
        for (let far = 0; far <= 100; far++) {
          slider.value = far; slider.dispatchEvent(new Event('input'));
          const it = box('.protein > circle:not([opacity]), .protein > g:not(.grip)'), [er, golgi, bag, skin] = ['.er', '.golgi', '.bag path', '.drawing > svg > g > g:nth-of-type(2)'].map(box), closed = Number(document.querySelector('.bag').getAttribute('opacity')) && /A[\d.]+ [\d.]+ 0 1 1 /.test(document.querySelector('.bag path').getAttribute('d')) && Math.abs(bag.right - bag.left - (bag.bottom - bag.top)) < 1;
          if (!(it.left > er.right && it.right < golgi.left) && !(it.left > golgi.right && it.right < skin.left)) continue;
          travels++; if (!closed || !within(it, bag, 2)) found.push(`at ${far} it is bare`);
          else if (Math.hypot(...middle(it).map((v, i) => v - middle(bag)[i])) > 6) found.push(`at ${far} it is not in the middle of its vesicle`);
          else if (document.querySelector('.grip > rect').getBoundingClientRect().top < bag.bottom - (bag.bottom - bag.top) / 8) found.push(`at ${far} the handle covers the vesicle`);
        }
        return travels > 25 ? found : [`it only travels at ${travels} places`];
      });
      assert.deepEqual(bare, []);
    });

    check(`on ${on} the protein goes with the keys, and says where it is`, calm, async (page) => {
      const slider = page.getByRole('slider', { name: 'Pull the protein along its way out' }), passed = [0];
      await page.locator('.page .from a').nth(1).focus();
      for (let i = 0; i < 12 && !(await slider.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
      const ring = () => page.locator('.grip > rect').evaluate((el) => [getComputedStyle(el).stroke, getComputedStyle(el).strokeWidth]);
      assert.deepEqual(await ring(), ['rgb(43, 74, 139)', '4px'], 'the handle shows that the keyboard is on it');
      for (let i = 1; i <= 100; i++) {
        await page.keyboard.press('ArrowRight');
        const { told, far } = await whereIs(page), at = PLACES.findIndex(([stop]) => stop === told);
        assert.equal(far, i);
        if (at !== passed.at(-1)) { passed.push(at); isAt(await whereIs(page), at, 'with the keys'); }
      }
      assert.deepEqual(passed, [0, 1, 2, 3, 4]);
      await page.keyboard.press('Home');
      isAt(await whereIs(page), 0, 'back at the start');
      await page.keyboard.press('End');
      isAt(await whereIs(page), 4, 'at the end');
      if (phone) await page.waitForFunction(() => { const pane = document.querySelector('.passage').getBoundingClientRect(), { top } = document.querySelector('.passage .lit').getClientRects()[0]; return top > pane.top - 4 && top + 16 < pane.bottom; }); // the page of the book goes along with it
    });

    check(`on ${on} the protein stands where the slider says, also when one comes back to the page`, calm, async (page) => {
      const slider = page.locator('.drawing input'), start = (await whereIs(page)).x;
      await slider.press('End');
      await page.goto(`${site.address}style.css`); // away, to anything that is small
      await page.goBack();
      await page.locator('.stops button').first().waitFor({ state: 'attached' });
      await page.evaluate(frame);
      isAt(await whereIs(page), 0, 'back again');
      assert.deepEqual([await slider.inputValue(), Math.round((await whereIs(page)).x - start)], ['0', 0]);
      await slider.press('ArrowRight');
      const { far, x } = await whereIs(page);
      assert.ok(far === 1 && x > start, `one key further it is at ${far}, ${x - start} on`);
    });

    check(`on ${on} a source comes only with what it stands for, opens, and closes again`, calm, async (page) => {
      for (const [name, within, whole, comes] of [
        ['Source 1', '.out', /^Jamieson and Palade 1967, Intracellular transport of secretory proteins in the pancreatic exocrine cell, part II$/, () => page.locator('.drawing input').press('End')],
        ['Source 2', '.newton', /^Isaac Newton, Principia \(1687\), Book I, Lemma II$/, async () => { for (let n = 6; n < 3072; n *= 2) await page.locator('.cut').click(); }],
      ]) {
        const number = page.getByRole('button', { name, exact: true }), link = page.locator(`${within} a`);
        assert.equal(await number.count(), 0, `${name} is there before anything needs it`);
        await comes();
        await number.waitFor();
        if (within === '.newton') await page.waitForFunction(() => { const { complete, naturalWidth } = document.querySelector('.newton img'); return complete && naturalWidth; }); // its picture is there before one asks for it
        const open = async () => [await number.getAttribute('aria-expanded'), await link.isVisible()];
        assert.deepEqual(await open(), ['false', false]);
        await number.click();
        assert.deepEqual(await open(), ['true', true]);
        assert.match(await link.innerText(), whole);
        assert.match(await link.getAttribute('href'), /^https:/);
        const { left, right } = await link.evaluate((el) => { const { left, right } = el.getBoundingClientRect(); return { left, right: innerWidth - right }; });
        assert.ok(left >= 0 && right >= 0, 'it stands in the window');
        await number.click();
        assert.deepEqual(await open(), ['false', false]);
        await number.click();
        await link.focus();
        await page.keyboard.press('Escape');
        assert.deepEqual([...await open(), await number.evaluate((el) => el === document.activeElement)], ['false', false, true]);
      }
    });

    check(`on ${on} each answer gets its mark, the sheet says what was checked for it, and one can change one’s mind`, calm, async (page) => {
      const answers = page.locator('.answers button'), opens = page.locator('.opens'), inside = page.locator('.inside'), again = page.locator('.again'), wire = page.locator('.switch'), said = WIRE;
      assert.deepEqual([await answers.allInnerTexts(), await page.locator('.mark').innerText(), await opens.isVisible(), await inside.isVisible(), await again.isVisible()], [said.options, '', false, false, false]);
      const high = await page.locator('.leaflet').evaluate((el) => el.offsetHeight);
      for (const width of phone ? [390, 360, 320, 430, 700, 820] : [1866, 1440, 1280, 1160, 1100, 1024, 1001]) for (const one of await answers.all()) {
        await page.setViewportSize({ ...options.viewport, width });
        await one.click();
        const over = await page.evaluate(() => { // what lies on what: the way into the sheet, the red mark, and the words
          const lines = (what) => [...document.querySelectorAll(what)].flatMap((el) => { const range = document.createRange(); range.selectNodeContents(el); return [...range.getClientRects()]; }), box = (what) => document.querySelector(what).getBoundingClientRect(), lies = (a, b, room) => a.left < b.right + room && b.left < a.right + room && a.top < b.bottom && b.top < a.bottom;
          const way = box('.opens'), mark = box('.answers [aria-pressed=true] .pen path'), words = lines('.answers button > span, .asks');
          return [lies(way, mark, 0) && 'the way into the sheet lies on the mark', words.some((line) => lies(way, line, 0)) && 'the way into the sheet lies on words', words.some((line) => lies(mark, line, 4)) && 'the mark lies on words', lines('.opens').length > 1 && lines('.opens')[1].top > lines('.opens')[0].bottom && 'the way in takes two lines'].filter(Boolean);
        });
        assert.deepEqual(over, [], `at ${width}`);
      }
      for (const [width, height] of phone ? [[390, 844]] : [[1286, 800], [1866, 860]]) for (const from of ['the head of the sheet', 'the answers']) { // whoever has just ticked one sees where it goes on
        await page.setViewportSize({ width, height });
        if (from === 'the answers') await page.locator('.answers').evaluate((el) => scrollTo({ top: el.getBoundingClientRect().bottom + scrollY - innerHeight + (matchMedia('(max-width: 1000px)').matches ? 60 : 8), behavior: 'instant' })); else await toView(page, '.front', 84);
        await answers.first().click();
        const { top, bottom } = await opens.evaluate((el) => el.getBoundingClientRect().toJSON());
        assert.ok(top > 62 && bottom <= height, `with ${from} in view at ${width} by ${height} the way in goes from ${top} to ${bottom}`);
      }
      await page.setViewportSize(options.viewport);
      for (const [n, i] of [0, 2, 1, 0, 1].entries()) {
        const right = i === said.answer, words = said.options[i];
        await answers.nth(i).click();
        assert.deepEqual(await answers.evaluateAll((all) => all.map((one) => one.getAttribute('aria-pressed'))), said.options.map((_, k) => `${k === i}`));
        assert.deepEqual(await answers.evaluateAll((all) => all.map((one) => (one.querySelector('.pen path').getAttribute('d').match(/M/g) ?? []).length)), said.options.map((_, k) => (k !== i ? 0 : right ? TICK : CROSS)), 'the mark stands at what was ticked, and nowhere else');
        const inner = n ? ` ${await page.locator('.why').textContent()}` : ''; // once the sheet is open, one hears that it says something else
        assert.deepEqual([await page.locator('.mark').innerText(), await page.locator('#heard').textContent()], right ? ['1', `${words}. Right. 1 of 1.${inner}`] : ['0', `${words}. Wrong. 0 of 1.${inner}`]);
        if (!phone) assert.equal(await page.locator('.leaflet').evaluate((el) => el.offsetHeight), high, 'the sheet gets higher or lower under the hand');
        // the wire further down has heard of it
        assert.deepEqual([await again.isVisible(), await page.locator('.strip-was').innerText(), await strokes(page, '.strip-was .pen path')], [true, words, right ? TICK : CROSS]);
        if (!n) {
          assert.ok(!await inside.isVisible());
          await opens.click();
          await inside.waitFor();
          assert.ok(!await opens.isVisible() && await wire.evaluate((el) => el === document.activeElement), 'the keyboard goes on inside');
        }
        assert.equal(await page.locator('.your').innerText(), words);
        const why = bare(await page.locator('.why').innerText());
        assert.ok(why.length > 60 && bare(right ? said.because : said.why[i]).startsWith(why), `this was not checked: ${why}`);
        // the current: off until one switches it on
        const live = async () => [await wire.innerText(), await page.locator('.inside .push path').count(), await page.locator('.inside .runs').count(), await page.locator('.tells').isVisible(), await circuit(page, '.inside')];
        assert.deepEqual(await live(), ['Switch it on', 0, 0, false, 'open']);
        assert.equal(await wire.evaluate((el) => getComputedStyle(el).backgroundColor), 'rgb(255, 220, 94)', 'it is the thing to press here');
        await wire.click();
        assert.deepEqual(await live(), ['Switch it off', 1, 3, true, 'closed']);
        assert.equal(await page.locator('#heard').textContent(), await page.locator('.tells').textContent());
        const tells = bare(await page.locator('.tells').innerText());
        assert.ok(tells.length > 60 && bare(said.because).includes(tells), `this was not checked: ${tells}`);
        if (n % 2) { await wire.click(); assert.deepEqual(await live(), ['Switch it on', 0, 0, false, 'open']); }
      }
    });

    check(`on ${on} the wire comes back pushed out, and hangs down again whatever one says of it`, calm, async (page) => {
      const choices = page.locator('.again .choices button'), pushed = () => page.locator('.again .push path').count(), said = WIRE.again;
      assert.equal(await page.locator('.again').isVisible(), false, 'not before the test was taken');
      await page.locator('.answers button').first().click();
      assert.deepEqual([await choices.allInnerTexts(), await pushed(), await circuit(page, '.again'), await page.locator('.says-why').innerText()], [said.options, 1, 'closed', '']);
      for (const i of [1, 2, 0, 1]) {
        await choices.nth(i).click();
        assert.deepEqual(await choices.evaluateAll((all) => all.map((one) => [one.getAttribute('aria-pressed'), one.dataset.is])), said.options.map((_, k) => [`${k === i}`, k !== i ? '' : i === said.answer ? 'right' : 'wrong']));
        assert.deepEqual([await pushed(), await circuit(page, '.again')], [0, 'open'], 'without a current nothing pushes it');
        const why = await page.locator('.says-why').innerText(), lesson = bare(`${said.why[i] ?? ''} ${said.because}`);
        assert.ok(why.length > 40 && why.split(/(?<=[.?]) /).every((one) => lesson.includes(bare(one))), `this was not checked: ${why}`);
      }
    });

    check(`on ${on} the slices add up, however thin one cuts them`, calm, async (page) => {
      for (let n = 6; n <= 3072; n *= 2) {
        const [low, gaps] = await areas(page), seen = Math.min(n, 192); // finer than that nobody sees, and it is not drawn
        assert.deepEqual([await page.locator('.many').innerText(), await sums(page)], [`${n.toLocaleString('en-US')} slices`, [put(under(n)), put(over(n))]]);
        assert.ok(Math.abs(low - under(seen)) < .3 && Math.abs(low + gaps - over(seen)) < .3, `${n} slices are drawn that make ${low} and ${low + gaps}`);
        const [a, b, line] = await page.evaluate(() => [...['low-mark', 'high-mark'].map((one) => new DOMMatrix(getComputedStyle(document.querySelector(`.graph .${one}`)).transform).e), Number(document.querySelector('.ticks text:last-child').getAttribute('x')) - Number(document.querySelector('.ticks text').getAttribute('x'))]);
        assert.ok(Math.abs((b - a) / line - (over(n) - under(n)) / 50) < .002, `the two sums stand ${b - a} apart on the line at ${n}`);
        assert.equal(await page.locator('.cut').innerText(), n < 3072 ? 'Cut every slice in two' : 'Start again');
        assert.equal(await page.locator('.newton > p').isVisible(), n === 3072);
        if (n === 3072) { // the limit is no way back: it stays as fine as it is, and says what does not change
          await page.locator('.formula').getByRole('button', { name: 'The limit as n goes to infinity' }).click();
          assert.deepEqual([await page.locator('.many').innerText(), await sums(page), await page.locator('.note').innerText(), await page.locator('.newton > p').isVisible()], ['3,072 slices', ['71.96', '72.04'], 'However thin you cut, 72 stays inside.', true]);
          for (const name of ['f of x i', 'Delta x']) { // a slice of these is thinner than a hair, and one sees it all the same
            await page.locator('.formula').getByRole('button', { name, exact: true }).click();
            const wide = await page.locator('.lit path').first().evaluate((el) => el.getBoundingClientRect().width);
            assert.ok(wide > 4 && wide < 9, `${name} lights up ${wide} wide`);
          }
        }
        await page.locator('.cut').click();
        assert.equal(await page.locator('#heard').textContent(), n < 3072 ? `${(n * 2).toLocaleString('en-US')} slices make ${put(under(n * 2))} and ${put(over(n * 2))}.` : '6 slices make 55 and 91.');
      }
      assert.deepEqual([await page.locator('.many').innerText(), await sums(page), await page.locator('.newton > p').isVisible()], ['6 slices', ['55', '91'], false]);
    });

    check(`on ${on} each piece of the formula says what it is, and lights up in the drawing beside it`, calm, async (page) => {
      const lit = () => page.evaluate(() => { const box = (el) => { const { width, height } = el.getBBox(); return [width, height].map(Math.round); }; return { slices: [...document.querySelectorAll('.lit path:first-child, .lit path[opacity="1"]')].map(box), area: getComputedStyle(document.querySelector('.graph .under')).opacity }; });
      const all = [
        ['The integral of f of x, from a to b', 'The area itself. One number, somewhere between the two.', { slices: [], area: '1' }],
        ['The sum over all slices', 'Add them all up. 0 + 1 + 4 + 9 + 16 + 25 = 55', { slices: [0, 1, 4, 9, 16, 25].map((y) => [117, Math.round(y / 36 * 380)]), area: '0' }],
        ['f of x i', '16 high. A slice is as tall as the curve is there.', { slices: [[117, 169]], area: '0' }],
        ['Delta x', '1 wide. How wide one slice is.', { slices: [[117, 169]], area: '0' }],
        ['The limit as n goes to infinity', 'Cut, and cut again. Every slice in two, without end.', { slices: [], area: '0' }],
      ];
      for (const [name, says, shows] of all) {
        const piece = page.locator('.formula').getByRole('button', { name, exact: true });
        await toView(page, '.formula', 690); // from where the graph ends below the window
        await piece.click();
        assert.deepEqual([await page.locator('.note').innerText(), await lit()], [says, shows], name);
        assert.deepEqual(await page.locator('.formula button[aria-pressed=true]').evaluateAll((on) => on.map((one) => one.getAttribute('aria-label'))), [name]);
        const [top, foot] = await page.evaluate(() => { const svg = document.querySelector('.graph > svg'), { top, height } = svg.getBoundingClientRect(); return [document.querySelector('.formula [aria-pressed=true]').getBoundingClientRect().top - document.querySelector('.top').offsetHeight, innerHeight - (top + height * 420 / svg.viewBox.baseVal.height)]; });
        assert.ok(top >= 0 && foot >= 0, `“${name}” is ${top} under the bar, and the foot of the graph ${foot} over the end of the window`);
      }
      assert.equal(await page.locator('.many').innerText(), '12 slices', 'the limit cuts them');
      await page.locator('.cut').click();
      assert.deepEqual(await page.locator('.formula button[aria-pressed=true]').count(), 0);
    });
  }

  check('on a phone the page of the book is a window of whole lines, with a bar that shows there is more; on a computer it is all there', { ...PHONE, reducedMotion: 'reduce' }, async (page) => {
    const window = () => page.evaluate(() => {
      const pane = document.querySelector('.passage'), box = pane.getBoundingClientRect(), bar = document.querySelector('.far'), thumb = getComputedStyle(bar, '::before'), range = document.createRange(); range.selectNodeContents(pane);
      const cut = [...range.getClientRects()].filter(({ top, bottom, height }) => { const seen = Math.min(bottom, box.bottom) - Math.max(top, box.top); return height < 30 && seen > 4 && seen < height - 4; }).length;
      return { cut, bar: bar.checkVisibility(), tab: pane.tabIndex, thumb: bar.checkVisibility() ? [parseFloat(thumb.top) / bar.clientHeight - pane.scrollTop / pane.scrollHeight, parseFloat(thumb.height) / bar.clientHeight - pane.clientHeight / pane.scrollHeight].every((off) => Math.abs(off) < .02) : null };
    });
    for (const width of [390, 360, 320, 430, 700]) {
      await page.setViewportSize({ width, height: 844 });
      for (const [i, [stop]] of PLACES.entries()) {
        await page.locator('.passage [data-stop]').nth(i).evaluate((line) => line.click());
        await page.evaluate(frame);
        assert.deepEqual(await window(), { cut: 0, bar: true, tab: 0, thumb: true }, `at ${width}, at “${stop}”`);
        assert.ok((await whereIs(page)).begins);
      }
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate(frame);
    assert.deepEqual(await window(), { cut: 0, bar: false, tab: -1, thumb: null });
  });

  check('on a phone the name of the place is a caption and does not look like something to press', { ...PHONE, reducedMotion: 'reduce' }, async (page) => {
    await toView(page, '.drawing');
    assert.deepEqual(await page.locator('.stops b:visible').evaluateAll((all) => all.map((one) => [getComputedStyle(one).boxShadow, getComputedStyle(one.parentElement).cursor])), [['none', 'auto']]);
    await page.locator('.stops button:visible').tap();
    assert.ok(await page.locator('.plate-pull').isVisible(), 'a tap on it takes the hint away, and nothing was pulled');
    await page.locator('.drawing input').press('ArrowRight');
    assert.ok(!await page.locator('.plate-pull').isVisible());
  });

  check('an opened source lies on nothing that one can press', { reducedMotion: 'reduce' }, async (page) => {
    await page.locator('.drawing input').press('End');
    await page.locator('.out .num').click();
    for (const width of [1001, 1024, 1100, 1180, 1240, 1280, 1300, 1301, 1366, 1440, 1866]) {
      await page.setViewportSize({ width, height: 800 });
      const [right, left] = await page.evaluate(() => [document.querySelector('.out .leaf').getBoundingClientRect().right, document.querySelector('.drawing .cue').getBoundingClientRect().left]);
      assert.ok(left - right >= 6, `at ${width} the source ends at ${right}, and “Start the lesson” begins at ${left}`);
    }
  });

  check('with letters half as large again the words of the pages still fit', { reducedMotion: 'reduce' }, async (page) => {
    await page.evaluate(() => { for (const [el, px] of [...document.querySelectorAll('.sides *')].filter((el) => !el.closest('svg')).map((el) => [el, parseFloat(getComputedStyle(el).fontSize)])) el.style.fontSize = `${px * 1.5}px`; });
    await page.locator('.drawing input').press('End');
    await page.locator('.answers button').nth(1).click();
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    for (const width of [1024, 1280, 1866]) {
      await page.setViewportSize({ width, height: 860 });
      assert.deepEqual([await page.evaluate(misfits), await page.evaluate(() => document.documentElement.scrollWidth)], [[], width], `closed at ${width}`);
    }
    await page.locator('.opens').click();
    for (let n = 6; n < 3072; n *= 2) await page.locator('.cut').click();
    for (const piece of ['area', 'tall']) for (const width of [1024, 1280, 1866]) {
      await page.locator(`[data-piece=${piece}]`).evaluate((el) => { el.click(); scrollTo({ top: 0, behavior: 'instant' }); });
      await page.setViewportSize({ width, height: 860 });
      assert.deepEqual([await page.evaluate(misfits), await page.evaluate(() => document.documentElement.scrollWidth)], [[], width], `opened at ${width}`);
    }
  });

  it('the page does not give away what the lesson beside it asks first', async () => {
    const first = questionsOf(await wordsOf('cell')).find(({ options }) => options), right = first.options[first.answer];
    const beside = html.slice(html.indexOf('class="spread"'), html.indexOf('class="test"')).replace(/<svg.*?<\/svg>/gs, '').replace(/<[^>]+>/g, ' ');
    if (/second|minute|hour/i.test(right)) assert.doesNotMatch(beside, /hour|minute/i); // how long something takes is given away by any time
    const wordsIn = (text) => text.toLowerCase().match(/[a-z]{4,}|\d+/g) ?? [], others = first.options.filter((one) => one !== right).flatMap(wordsIn), own = wordsIn(right).filter((word) => !others.includes(word)); // what sets it apart from the others
    if (own.length) for (const sentence of beside.split(/[.?!]\s/)) assert.ok(!own.every((word) => wordsIn(sentence).includes(word)), `“${right}” is given away: ${sentence.trim()}`);
  });

  it('the wire of the home page and the lesson on the motor do not contradict each other', async (t) => {
    const asks = (one, wire) => wire.options.every((option) => one.options.includes(option)); // the lesson may offer more
    let compared = 0;
    for (const one of questionsOf(await wordsOf('motor'))) for (const wire of [WIRE, WIRE.again]) if (one.options && asks(one, wire)) { assert.equal(one.options[one.answer], wire.options[wire.answer], one.q); compared++; }
    if (!compared) t.diagnostic('the lesson asks neither of the two questions about the wire: nothing was compared');
  });

  check('a finger that goes up or down over the drawing scrolls the page, also from the protein, and one that pulls aslant pulls', { ...PHONE, reducedMotion: 'reduce' }, async (page) => {
    const touch = await finger(page), swipe = async (what, by, across = 0) => {
      await toView(page, '.drawing', 330);
      const from = await still(page), { x, y } = await page.locator(what).first().evaluate((el) => { const { x, y, width, height } = el.getBoundingClientRect(); return { x: x + width / 2, y: y + height / 2 }; }), was = (await whereIs(page)).far;
      await touch.down(x, y);
      await touch.to(x + across, y + by);
      await touch.up();
      return { scrolled: await still(page) - from, pulled: (await whereIs(page)).far - was };
    };
    for (const what of ['.grip > rect', '.drawing']) {
      const { scrolled, pulled } = await swipe(what, -200, 6);
      assert.ok(scrolled > 120 && pulled < 5, `up from ${what}: scrolled ${scrolled}, pulled ${pulled}`);
    }
    const down = await swipe('.grip > rect', 180, 4);
    assert.ok(down.scrolled < -110 && Math.abs(down.pulled) < 5, `down from the protein: ${JSON.stringify(down)}`);
    const aslant = await swipe('.grip > rect', -60, 130);
    assert.ok(aslant.scrolled === 0 && aslant.pulled > 25, `aslant: ${JSON.stringify(aslant)}`);
  });

  check('all that moves comes to the same end when it moves, and a quick hand does not have to wait', {}, async (page) => {
    await page.locator('.stops button').last().click();
    assert.ok((await whereIs(page)).far < 100, 'it goes there, it is not there at once');
    await page.waitForFunction(() => document.querySelector('.drawing input').value === '100');
    isAt(await whereIs(page), 4, 'when it has arrived');
    await page.evaluate(() => { window.seen = []; requestAnimationFrame(function look() { const low = Number(document.querySelector('.graph .sum').textContent); if (seen.at(-1) !== low) seen.push(low); requestAnimationFrame(look); }); });
    await page.locator('.cut').evaluate(async (cut) => { for (let n = 6; n < 96; n *= 2) { cut.click(); await new Promise((done) => { setTimeout(done, 90); }); } }); // before the last ones are done
    assert.equal(await page.locator('.many').innerText(), '96 slices');
    await page.waitForFunction((to) => [...document.querySelectorAll('.graph .sum')].map((one) => one.textContent).join() === to, [put(under(96)), put(over(96))].join());
    const [low, gaps] = await areas(page), seen = await page.evaluate(() => seen);
    assert.ok(Math.abs(low - under(96)) < .3 && Math.abs(low + gaps - over(96)) < .3);
    assert.ok(seen.length > 5 && seen.every((sum, i) => !i || sum >= seen[i - 1]), `the sum goes to and fro: ${seen}`);
    await page.locator('.answers button').first().click();
    await page.locator('.opens').click();
    await page.locator('.switch').click();
    await page.locator('.inside .push path').waitFor();
    await page.locator('.switch').click();
    await page.waitForFunction(() => !document.querySelector('.inside .push path'));
  });

  check('the drawings stand there before any script has run, and are what the scripts draw first', { loses: true, reducedMotion: 'reduce', viewport: { width: 1280, height: 720 } }, async (page) => { // so large a window has tools/sides.mjs
    const shapes = (of) => page.evaluate((of) => { const from = of ? new DOMParser().parseFromString(of, 'text/html') : document; return Object.fromEntries(['.drawing > svg', '.printed', '.graph > svg'].map((one) => [one, from.querySelector(one).innerHTML])); }, of);
    await page.locator('.stops button').first().waitFor();
    assert.deepEqual(await shapes(html), await shapes(), 'run node site/tools/sides.mjs');
    await page.route('**/sides/*.js', () => {}); // they hang
    await page.goto(site.address, { waitUntil: 'commit' });
    await page.locator('.foot').waitFor();
    for (const [width, height] of [[1280, 720], [390, 844], [844, 390], [2560, 1300], [320, 640]]) {
      await page.setViewportSize({ width, height });
      for (const one of ['.drawing > svg', '.printed', '.graph > svg']) {
        await toView(page, one);
        const { wide, high, many, right } = await page.locator(one).evaluate((svg) => { const { width, height, right } = svg.getBoundingClientRect(), inside = [...svg.querySelectorAll('path, circle')].filter((shape) => { const at = shape.getBoundingClientRect(); return at.width + at.height > 4 && at.right > 0 && at.left < innerWidth; }); return { wide: width, high: height, many: inside.length, right }; });
        assert.ok(wide > 200 && high > 160 && many > 7 && right <= width + 1, `${one} at ${width} by ${height}: ${wide} by ${high}, with ${many} shapes in sight`);
      }
    }
  });

  check('the drawings fill their places in every window, however one came there', { reducedMotion: 'reduce' }, async (page) => {
    for (const [width, height] of [[390, 844], [844, 390], [390, 844], [1280, 800], [768, 1024], [1024, 768], [1920, 1080], [320, 640], [2560, 1300], [1024, 1366], [1001, 1366], [1001, 700], [1112, 834], [1280, 1024], [1366, 1024], [1440, 1000]]) {
      await page.setViewportSize({ width, height });
      await toView(page, '.graph > svg');
      await page.evaluate(frame);
      const { graph, drawing, view, x, wide } = await page.evaluate(() => { const at = (what) => { const { left, right, width, height } = document.querySelector(what).getBoundingClientRect(); return { left, right, width, height }; }, { width, height } = document.querySelector('.drawing > svg').viewBox.baseVal, grip = document.querySelector('.grip > rect').getBoundingClientRect(); return { graph: at('.graph .low'), drawing: at('.drawing'), view: width / height, x: grip.x, wide: grip.width }; }), where = `at ${width} by ${height}`;
      assert.ok(graph.width > 190 && graph.height > 100 && graph.left > 0 && graph.right < width, `the graph is ${graph.width} by ${graph.height} ${where}`);
      assert.ok(Math.abs(view - drawing.width / drawing.height) < .02, `there is a blank beside the cell ${where}`);
      assert.ok(wide > 33 && x > drawing.left && x + wide < drawing.right, `the handle is ${wide} wide ${where}`);
    }
  });

  check('the bands begin and end on the same lines, and what stands beside a page too', { reducedMotion: 'reduce' }, async (page) => {
    await page.locator('.answers button').first().click();
    await page.locator('.opens').click();
    for (const width of [1001, 1280, 1440, 1866, 2560]) {
      await page.setViewportSize({ width, height: 860 });
      const at = await page.evaluate(() => { const edge = (what, side) => { const range = document.createRange(); range.selectNodeContents(document.querySelector(what)); return Math.round(range.getBoundingClientRect()[side]); }, box = (what, side) => Math.round(document.querySelector(what).getBoundingClientRect()[side]); return { left: [edge('.passage', 'left'), box('.leaflet', 'left'), box('.definite .page', 'left'), box('.again', 'left'), edge('#what-t', 'left')], right: [box('.leaflet', 'right'), box('.definite', 'right'), box('.again', 'right'), box('.lesson', 'right')], pages: [box('.spread .page', 'right'), box('.definite .page', 'right')], formula: [box('.formula', 'left') - edge('.definite .title', 'left'), Math.min(0, box('.definite .column', 'right') - box('.formula', 'right'))] }; });
      for (const [line, all] of Object.entries(at)) assert.ok(Math.max(...all) - Math.min(...all) <= 2, `${line} at ${width}: ${all}`);
    }
  });

  check('with all of it opened nothing scrolls sideways, the words fit, and they stand out', { reducedMotion: 'reduce' }, async (page) => {
    await page.locator('.drawing input').press('End');
    await page.locator('.out .num').click();
    await page.locator('.answers button').nth(2).click();
    await page.locator('.opens').click();
    await page.locator('.switch').click();
    await page.locator('.again .choices button').nth(2).click();
    for (let n = 6; n < 3072; n *= 2) await page.locator('.cut').click();
    for (const width of [320, 360, 390, 430, 640, 700, 701, 820, 1000, 1001, 1160, 1280, 1300, 1301, 1866, 2560]) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await page.evaluate(frame);
      for (const piece of ['area', 'sum', 'tall', 'wide', 'cut']) { // what each piece says is longer or shorter
        await page.locator(`[data-piece=${piece}]`).evaluate((el) => { el.click(); scrollTo({ top: 0, behavior: 'instant' }); });
        assert.deepEqual([await page.evaluate(() => document.documentElement.scrollWidth), await page.evaluate(misfits)], [width, []], `at ${width} with “${piece}” pressed`);
        const { small, over, apart } = await page.evaluate(() => {
          const svg = document.querySelector('.graph > svg'), { a } = svg.getScreenCTM(), corner = (what) => { const range = document.createRange(); range.selectNodeContents(document.querySelector(what)); return [...range.getClientRects()].map(({ right, bottom }) => new DOMPoint(right, bottom).matrixTransform(svg.getScreenCTM().inverse())); }, edge = (what, side, of) => { const range = document.createRange(); range.selectNodeContents(document.querySelector(what)); return of(...[...range.getClientRects()].map((line) => line[side])); };
          const curve = (x) => 420 - ((x - 8) / 700 * 6) ** 2 / 36 * 380;
          return { small: [...svg.querySelectorAll('text')].filter((one) => parseFloat(getComputedStyle(one).fontSize) * a < 12.95).map((one) => `${one.textContent} ${parseFloat(getComputedStyle(one).fontSize) * a}`), over: [...corner('.note'), ...corner('.newton > p')].filter(({ x, y }) => y > 0 && y < 420 && y > curve(Math.max(8, x)) - 4).length, apart: edge('.newton > p', 'top', Math.min) - edge('.note', 'bottom', Math.max) };
        });
        assert.deepEqual([small, over], [[], 0], `at ${width} with “${piece}” pressed: letters in the graph that are too small, and words that reach the curve`);
        assert.ok(apart > 0, `at ${width} with “${piece}” pressed Newton’s line begins ${-apart} over the end of the note`);
      }
      if (width > 700) assert.deepEqual(await page.locator('.stops b').evaluateAll((all) => all.filter((one) => one.getClientRects().length > 1 || one.offsetHeight > 30).map((one) => one.textContent)), [], `names in two lines at ${width}`);
      const num = page.locator('.newton .num'); // Newton’s picture lies on the page of the book, or under its number
      await num.click();
      const { left, right, wide } = await page.locator('.newton figure').evaluate((el) => ({ ...el.getBoundingClientRect().toJSON(), wide: document.documentElement.scrollWidth }));
      assert.ok(left >= 0 && right <= width && wide === width, `Newton’s picture goes from ${left} to ${right} at ${width}`);
      assert.deepEqual(await page.evaluate(weak), [], `at ${width}`);
      await num.click();
    }
  });

  check('a screen reader hears a name for all one can press or see there', { reducedMotion: 'reduce' }, async (page, t, context) => {
    await page.locator('.drawing input').press('End');
    await page.locator('.answers button').first().click();
    await page.locator('.opens').click();
    const wire = await context.newCDPSession(page), { root } = await wire.send('DOM.getDocument', {}), { nodeId } = await wire.send('DOM.querySelector', { nodeId: root.nodeId, selector: '.sides' }), { nodes } = await wire.send('Accessibility.queryAXTree', { nodeId });
    const heard = nodes.filter(({ ignored, role }) => !ignored && ['button', 'link', 'slider', 'image', 'img', 'group', 'region', 'heading'].includes(role?.value)).map(({ role, name }) => [role.value, name?.value ?? '']);
    assert.deepEqual(heard.filter(([, name]) => name.length < 4), []);
    const of = (...roles) => heard.filter(([role]) => roles.includes(role)).map(([, name]) => name);
    assert.deepEqual(of('region'), ['How does a protein get out of a cell?', 'Physics test', 'How much is under the curve?', 'The wire, once more']);
    assert.deepEqual(of('slider'), ['Pull the protein along its way out']);
    assert.ok(of('group').includes('The Endomembrane System and Proteins'), `${of('group')}`);
    assert.equal(of('image', 'img').length, 4, `drawings with a name: ${of('image', 'img')}`);
    assert.deepEqual(of('button').filter((name) => /^(Source|Delta|f of|The (integral|limit|sum)|Switch|Cut)/.test(name)), ['Source 1', 'Switch it on', 'The integral of f of x, from a to b', 'The limit as n goes to infinity', 'The sum over all slices', 'f of x i', 'Delta x', 'Cut every slice in two']);
  });

  it('each passage names its book, its chapter and its licence, and the foot leaves them out of the site’s own', () => {
    const words = (from) => from.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(), leads = (from) => [...from.matchAll(/href="([^"]+)"/g)].map(([, to]) => to), LICENCE = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
    assert.deepEqual([...html.matchAll(/<p class="from">(.*?)<\/p>/gs)].map(([, from]) => [words(from), ...leads(from)]), [
      ['OpenStax, Biology 2e, chapter 4.4, shortened. CC BY-NC-SA 4.0', 'https://openstax.org/books/biology-2e/pages/4-4-the-endomembrane-system-and-proteins', LICENCE],
      ['OpenStax, Calculus Volume 1, chapter 5.2, shortened. CC BY-NC-SA 4.0', 'https://openstax.org/books/calculus-volume-1/pages/5-2-the-definite-integral', LICENCE],
    ]);
    const foot = html.slice(html.indexOf('<footer'));
    assert.match(words(foot), /MIT licence, but for the two passages from OpenStax, which stay under CC BY-NC-SA 4\.0/);
    assert.ok(leads(foot).includes(LICENCE));
  });
};

// ---------- The whole page ----------

const wholePage = () => {
  for (const [name, widths] of Object.entries({ phones: [320, 359, 360, 390, 430, 460, 461, 640], tablets: [641, 700, 701, 740, 768, 820, 860, 861], computers: [1000, 1001, 1024, 1159, 1160, 1280, 1440, 1920, 2560] })) {
    check(`nothing scrolls sideways and all words fit on ${name}`, { reducedMotion: 'reduce' }, async (page) => {
      for (const width of widths) {
        await page.setViewportSize({ width, height: 800 });
        await page.waitForFunction((to) => innerWidth === to, width);
        for (const way of Object.keys(WAYS)) {
          await page.locator(`#tab-${way}`).evaluate((tab) => tab.click());
          const [wide, wrong] = [await page.evaluate(() => document.documentElement.scrollWidth), await page.evaluate(misfits)];
          assert.deepEqual([wide, wrong], [width, []], `at ${width} with ${WAYS[way].tab} open`);
        }
        const cut = await page.locator('.plate button').evaluateAll((picks) => picks.filter((pick) => {
          pick.click();
          const { scrollWidth, clientWidth } = document.querySelector('#topic');
          return scrollWidth > clientWidth;
        }).map((pick) => pick.innerText));
        assert.deepEqual(cut, [], `cut off in the line for one’s own topic at ${width}`);
        for (const long of ['how the bones, muscles and nerves of a hand work together when it plays a piano.', 'https://en.wikipedia.org/wiki/Fundamental_theorem_of_calculus']) {
          await page.locator('#topic').fill(long);
          assert.deepEqual([await page.evaluate(() => document.documentElement.scrollWidth), await page.evaluate(misfits)], [width, []], `with “${long}” at ${width}`);
        }
        await page.locator('#topic').fill('');
        assert.ok(width <= 700 || await page.evaluate(() => document.querySelector('.lesson img').getBoundingClientRect().bottom >= document.querySelector('.lesson').getBoundingClientRect().bottom - 2), `there is a gap under the picture of the lesson at ${width}`);
      }
    });
  }

  check('the keyboard shows where it is on every link and button', { reducedMotion: 'reduce' }, async (page) => {
    const seen = new Set();
    for (;;) {
      await page.keyboard.press('Tab');
      const at = await page.evaluate(() => {
        const el = document.activeElement;
        if (el === document.body) return null;
        const { outlineStyle, outlineWidth, borderBottomColor } = getComputedStyle(el.id === 'topic' ? el.closest('.topic') : el);
        return { index: [...document.querySelectorAll('*')].indexOf(el), what: el.outerHTML.slice(0, 90), ring: el.id === 'topic' ? borderBottomColor === 'rgb(43, 74, 139)' && 'solid 2px' : `${outlineStyle} ${outlineWidth}` };
      });
      if (!at || seen.has(at.index)) break;
      seen.add(at.index);
      assert.equal(at.ring, 'solid 2px', at.what);
    }
    assert.ok(seen.size > 45, `the keyboard only got to ${seen.size} of them`);
  });

  check('where Windows puts in a few colours of its own, what is chosen is underlined and the drawings keep their paper', { forcedColors: 'active', colorScheme: 'dark' }, async (page) => {
    await page.locator('.plate button').nth(3).click();
    await page.locator('#tab-code').click();
    for (const row of ['.which', '.plate', '[role=tablist]', '.system']) {
      const all = await page.locator(`${row} :is([aria-pressed], [aria-selected]):visible`).evaluateAll((buttons) => buttons.map((one) => ({ words: one.innerText, chosen: one.matches('[aria-pressed=true], [aria-selected=true]'), underlined: getComputedStyle(one).textDecorationLine === 'underline' })));
      assert.deepEqual([all.filter(({ chosen }) => chosen).length, all.filter(({ chosen, underlined }) => chosen !== underlined)], [1, []], row);
    }
    // and in the pages above them: the place on the way with its sentence, the answers, and the piece of the formula, which has no words to underline
    await page.locator('.drawing input').press('End');
    await page.locator('.answers button').first().click();
    await page.locator('.again .choices button').nth(1).click();
    await page.locator('[data-piece=tall]').click();
    for (const [of, chosen] of [['.stops b', '[aria-current=step] b'], ['.passage [data-stop]', '.lit'], ['.answers button', '[aria-pressed=true]'], ['.again .choices button', '[aria-pressed=true]']]) assert.deepEqual(await page.locator(of).evaluateAll((all, chosen) => [all.filter((one) => one.matches(chosen)).length, all.filter((one) => one.matches(chosen) !== (getComputedStyle(one).textDecorationLine === 'underline')).map((one) => one.textContent)], chosen), [1, []], of);
    assert.deepEqual(await page.locator('.formula button').evaluateAll((all) => all.filter((one) => getComputedStyle(one).backgroundColor === 'rgb(255, 220, 94)').map((one) => one.dataset.piece)), ['tall']);
    assert.deepEqual(await page.locator('.fig, .drawing > svg, .printed, .alive, .graph > svg').evaluateAll((drawings) => [...new Set(drawings.map((one) => `${getComputedStyle(one).backgroundColor}, ${getComputedStyle(one).forcedColorAdjust}`))]), ['rgb(255, 255, 255), none']);
  });

  check('on a phone no link of the foot stands alone on a row', PHONE, async (page) => {
    for (const width of [320, 360, 390, 430]) {
      await page.setViewportSize({ width, height: 800 });
      const rows = await page.locator('.foot nav a').evaluateAll((all) => { const rows = {}; for (const one of all) { const { top } = one.getBoundingClientRect(); rows[Math.round(top)] = (rows[Math.round(top)] ?? 0) + 1; } return Object.values(rows); });
      assert.ok(Math.min(...rows) > 1, `at ${width} the rows have ${rows}`);
    }
  });

  check('the name at the top keeps clear of the button beside it', PHONE, async (page) => {
    for (const width of [320, 340, 359, 360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      const [name, button] = await page.locator('.top-row').evaluate((row) => [row.querySelector('.brand'), row.querySelector('.btn')].map((one) => { const { left, right } = one.getBoundingClientRect(); return { left, right }; }));
      assert.ok(button.left - name.right >= 16, `at ${width} there are ${button.left - name.right} px between them`);
    }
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

  check('what comes in, comes once and quickly, and then all of it is there', {}, async (page) => {
    await page.waitForFunction(() => document.documentElement.classList.contains('scripted'));
    const slow = [];
    await page.evaluate(() => { window.long = []; document.addEventListener('animationstart', ({ target }) => { if (!target.closest('.hero-first')) for (const one of target.getAnimations()) window.long.push(one.effect.getComputedTiming().endTime); }, true); });
    await through(page);
    await page.waitForFunction(() => document.querySelectorAll('.arrives:not(.here)').length === 0);
    slow.push(...(await page.evaluate(() => window.long)).filter((ms) => ms > 900));
    assert.deepEqual(slow, []);
    await page.waitForFunction(() => document.getAnimations().every((one) => one.effect.target.closest('.hero-first')));
    const hidden = await page.evaluate(() => [...document.querySelectorAll('main > :not(.hero-first) *')].filter((el) => el.checkVisibility() && !el.closest('svg, [type=range]') // a drawing has shades of its own
      && getComputedStyle(el).opacity !== '1').map((el) => el.outerHTML.slice(0, 80)));
    assert.deepEqual(hidden, []);
    for (const stroke of await page.locator('.arrives:is(.marked, .grow)').all()) assert.match(await stroke.evaluate((el) => getComputedStyle(el).backgroundSize), /^100% /);
  });

  check('with less motion asked for, nothing under the first screen moves by itself', { reducedMotion: 'reduce' }, async (page) => {
    await through(page);
    await page.locator('.plate button').nth(3).click();
    await page.locator('.which button').nth(1).click();
    await page.locator('.questions summary').first().click();
    for (const one of ['.stops button:visible >> nth=-1', '.answers button >> nth=0', '.opens', '.switch', '.again .choices button >> nth=1', '.formula button >> nth=2', '.formula button >> nth=1', '.cut']) { // where one presses, what comes of it is there at once
      await page.locator(one).click();
      const [at, later] = await page.evaluate(async () => { const all = () => document.querySelector('.sides').innerHTML + scrollY, at = all(); await new Promise((done) => { setTimeout(done, 250); }); return [at, all()]; });
      assert.ok(at === later, `it still moves after a press on ${one}`);
    }
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), 'auto');
  });

  for (const [on, options] of Object.entries({ 'a computer': {}, 'a phone': PHONE })) {
    check(`under the first screen no words are small or grey on ${on}`, { ...options, reducedMotion: 'reduce' }, async (page) => {
      const found = await page.evaluate(() => {
        const found = new Set(), walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), INKS = ['rgb(29, 36, 51)', 'rgb(43, 42, 40)', 'rgb(255, 255, 255)']; // of the site, of a printed page, and on dark buttons
        let words = 0;
        while (walker.nextNode()) {
          const el = walker.currentNode.parentElement, text = walker.currentNode.data.trim(), { color, fontSize, opacity } = getComputedStyle(el);
          if (!text || !el.checkVisibility() || el.closest('.hero-first, .top, .sr, .skip, svg')) continue;
          words++;
          const button = el.closest('button, .btn, .cue, nav, pre, code, .num'); // the words on what one presses, and a command to copy
          if (!INKS.includes(color) || opacity !== '1' || parseFloat(fontSize) < (button ? 14 : 16)) found.add(`“${text.slice(0, 40)}” in ${color}, ${fontSize}`);
        }
        return words > 90 ? [...found] : [`only ${words} words`];
      });
      assert.deepEqual(found, []);
    });
  }

  check('all words stand out enough from what is behind them', { reducedMotion: 'reduce' }, async (page) => {
    assert.deepEqual(await page.evaluate(weak), []);
  });

  for (const width of [360, 1280]) {
    check(`without scripts everything can be read at ${width}, and nothing is a dead end`, { javaScriptEnabled: false, viewport: { width, height: 800 } }, async (page) => {
      const kit = await page.locator('.kit').innerText(), all = await page.locator('main').innerText(), first = LESSONS[SUBJECTS[0].subject];
      for (const { tab, copies, windows, opens, says } of Object.values(WAYS)) {
        for (const text of [tab, copies, windows, says]) assert.ok(!text || kit.includes(text), `not there to read: ${text}`);
        if (opens) assert.ok(await page.locator('.kit .btn:visible').evaluateAll((links, to) => links.some((link) => link.getAttribute('href') === to), opens), `no button for ${tab}`);
      }
      for (const text of [first.ask, 'how tides work', 'how Python lists work']) assert.ok(all.includes(text), `not there to read: ${text}`);
      assert.equal(await page.locator('.ways-in .all-ways:visible').getAttribute('href'), '#install');
      assert.equal(await page.locator('button:visible, select:visible, [data-start].btn:visible').count(), 0, 'no buttons that do nothing');
      // both sides of each page, with its drawing, and nothing that looks as if one could press or pull it
      for (const text of ['Ribosomes transfer their newly synthesized', 'Rough ER', 'the exit', 'It is pushed out sideways, toward neither pole', 'A magnet pushes a wire that carries current', 'definite integral', 'Blue fits under the curve.', 'too little', 'Jamieson and Palade 1967']) assert.ok(all.includes(text) || (await page.locator('.graph svg').textContent()).includes(text), `not there to read: ${text}`);
      for (const one of ['.drawing > svg', '.printed', '.inside .alive', '.graph > svg']) assert.ok(await page.locator(one).evaluate((svg) => { const { width, height, left, right } = svg.getBoundingClientRect(); return width > 200 && height > 130 && left > -1 && right < innerWidth + 1 && svg.querySelectorAll('path').length > 7; }), `the drawing ${one}`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.sides *')].filter((el) => el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility === 'visible' && !el.closest('a[href]') && (!['auto', 'default', 'text'].includes(getComputedStyle(el).cursor) || el.matches('button, input, .grip, .num, .opens'))).map((el) => el.outerHTML.slice(0, 80))), [], 'these look as if one could use them');
      assert.ok(await page.locator('.hero-frame:not([hidden]) .book img').isVisible());
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('main *')].filter((el) => el.checkVisibility() && !el.closest('svg, [type=range]') && getComputedStyle(el).opacity === '0').length), 0);
      assert.deepEqual([await page.evaluate(misfits), await page.evaluate(() => document.documentElement.scrollWidth)], [[], width]);
    });
  }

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

  it('three.js comes with the licence it points to', async () => {
    const [, name] = (await read('vendor/three.js')).match(/licence, see (\S+\.txt)/), answer = await fetch(`${site.address}vendor/${name}`);
    assert.equal(answer.status, 200, name);
    assert.match(await answer.text(), /Copyright © .* three\.js authors[^]*Permission is hereby granted/);
  });

  it('nothing one reads on the website or in a ready-made picture holds a dash, a semicolon or a colon', async () => {
    let said = 0; const found = [], look = (text, where) => { if (MARK.test(text.replace(/`[^`]*`/g, 'x'))) found.push(`${where}: ${text.trim().slice(0, 160)}`); };

    // The pages: their words, and what is read out or shown when they are shared. No code to copy and no drawing's outlines.
    for (const file of ['index.html', ...Object.values(LESSONS).map(({ page }) => page)]) {
      const page = (await read(file)).replace(/<!--.*?-->|<(style|script|code)\b.*?<\/\1>|<meta http-equiv[^>]*>/gs, ' ');
      for (const [, name, text] of page.matchAll(/\s(alt|title|aria-label|placeholder|content|data-asks|data-words)="([^"]*)"/g)) look(plain(text), `${file}, ${name}`);
      for (const text of page.split(/<\/?(?:p|h\d|li|ul|ol|div|section|header|footer|nav|main|a|button|label|figure|figcaption|blockquote|option|select|summary|details|title|svg|text|g)\b[^>]*>/)) look(plain(text.replace(/<[^>]*>/g, '')), file);
    }
    // What the scripts of the home page say, in quotes: the names in the pictures, their stories, answers, buttons. The text of a program on a drawn card is not ours, what begins with a bracket is a question to the browser, and the programs for the graphics card stay.
    for (const file of (await scripts()).filter((one) => !/-words\.js$|^lessons\/lesson\.js$/.test(one))) { // a lesson's words are read below, as are the labels of the lesson page. Its other words are held where it is made (src/page/)
      for (const text of quoted((await read(file)).replace(/^export const CODE = .*$/m, ''))) if (/[a-z]{3}/i.test(text) && !/^\s*[(<]|calc\(|\bvoid main\b|\bvec3\b|^uniform /.test(text)) { look(text, file); said++; }
    }
    // The labels in the lessons, which an older page wrote with a colon. One that is back means the lessons are to be made again by lessons.mjs.
    assert.deepEqual((await read('lessons/lesson.js')).match(/["'`](?:Photo|Tip|Why|Answer|Your goal|Your reason): /g), null, 'the lesson page here is an old one');
    // The words of the lessons, with what is said of their sources and photos, and those of the pictures that come ready-made with Visualize.
    const pictures = new URL('../../src/pictures/', import.meta.url), data = [['lessons.js', LESSONS]];
    for (const { page } of Object.values(LESSONS)) data.push([page, await wordsOf(page.match(/(\w+)\.html$/)[1])]);
    for (const file of (await readdir(pictures)).filter((one) => one.endsWith('.json'))) data.push([file, JSON.parse(await readFile(new URL(file, pictures), 'utf8'))]);
    const through = (part, where) => {
      if (typeof part === 'string') return look(part, where);
      for (const [key, inside] of Object.entries(part ?? {})) if (typeof inside === 'object' || typeof inside === 'string') if (!NOT_OURS(key, part)) through(inside, `${where}.${key}`);
    };
    for (const [file, all] of data) through(all, file);
    assert.ok(said > 1000, `it reads the scripts, ${said} texts`); assert.deepEqual(found, []);
  });

  it('the numbers in the words are true', () => {
    const first = LESSONS[SUBJECTS[0].subject];
    assert.match(ours.engines.node, /^>=20\.6\.0$/, NODE);
    assert.equal(ours.license, 'MIT');
    for (const [name, value] of Object.entries({ ask: first.ask, steps: first.steps, minutes: first.minutes })) assert.ok(html.includes(` data-fact="${name}">${value}<`), `the page says something else for ${name} before its scripts run`);
  });

  it('a browser is told to load nothing from anywhere else, but Python for the lessons that run some', async () => {
    const policy = (page) => Object.fromEntries(page.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1].split('; ').map((rule) => [rule.split(' ')[0], rule.split(' ').slice(1)]));
    const home = policy(html);
    assert.deepEqual(home['default-src'], ["'self'"]);
    for (const [name, from] of Object.entries(home)) assert.ok(from.length === 1 && ["'self'", "'none'"].includes(from[0]), `${name} ${from}`);
    for (const { page } of Object.values(LESSONS)) {
      const rules = policy(await read(page)), runs = RUNS.includes(page);
      assert.deepEqual([rules['default-src'], rules['base-uri'], rules['form-action']], [["'none'"], ["'none'"], ["'none'"]]);
      for (const [name, from] of Object.entries(rules)) for (const one of from) assert.ok(["'self'", "'none'"].includes(one) || (runs && ['script-src', 'connect-src', 'worker-src'].includes(name) && /^(blob:|'wasm-unsafe-eval'|https:\/\/cdn\.jsdelivr\.net\/npm\/pyodide@[\d.]+\/)$/.test(one)), `${page}: ${name} ${one}`);
    }
  });
};

// Drawing in 3D takes long without a graphics card, so the rest goes on beside it.
describe('The home page', { concurrency: 2 }, () => {
  after(async () => { // not outside: there Node 20 would wait for the browsers to be gone before it closes them
    await Promise.all([solid.close(), flat.close()]);
    site.close();
  });
  describe('The first screen', { concurrency: 2 }, firstScreen);
  describe('What is under it', { concurrency: 1 }, () => {
    describe('The pages beside what one can move', { concurrency: 3 }, theSides);
    describe('The lessons', { concurrency: 3 }, lessons);
    describe('One’s own topic, and copying', { concurrency: 1 }, ownTopic); // there is one clipboard
    describe('Install', { concurrency: 3 }, install);
    describe('The whole page', { concurrency: 3 }, wholePage);
  });
});
