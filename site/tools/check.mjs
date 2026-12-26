// Checks the website in a real browser, the way its visitors use it: node site/tools/check.mjs      (with --packed: the script that goes live, once pack.mjs has made it)
// What there is to check it reads from the page itself: the subjects of the first screen, and the lessons. What the pictures have in common is checked by hero.mjs. Each check gets a fresh page, and also fails on a page error, a missing file or a request to anywhere else.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';
import { BRIEF_LIMITS, domainOf } from '../../src/research/brief.js';
import LESSONS from '../lessons/lessons.js';
import { chromium, serve, SITE } from './serve.mjs';

const read = async (file) => (await readFile(join(SITE, file), 'utf8')).replaceAll('\r\n', '\n'); // as git may end the lines on Windows
const [html, ours] = await Promise.all([read('index.html'), readFile(join(SITE, '../package.json'), 'utf8').then(JSON.parse)]);

const ADDRESS = 'https://learn-mcp.pages.dev/';
const FILE = 'https://github.com/wilsont306/visualize-mcp/releases/latest/download/visualize-mcp.mcpb';
const NODE = 'Needs Node 20.6 or newer.', TERMINAL = `${NODE} In a terminal, the lesson opens as a page in your browser, not in the chat.`;

// Every way to install: its tab, the exact text its copy button gives (on Windows, where that differs), the address its button opens, what it has to say, and where a link in that leads. The commands were tried; change one here only with the page, and try it again.
const WAYS = {
  agent: { tab: 'Your agent', copies: 'Add the "learn" MCP server for me. It runs with: npx -y visualize-mcp', says: NODE },
  desktop: { tab: 'Claude Desktop', opens: FILE, says: 'Double-click the file and confirm.' },
  web: { tab: 'Claude web', copies: 'https://learn-mcp.wilstang306.workers.dev/mcp', says: 'In Claude, open Plugins → Add → Add custom connector, then paste this.', leads: 'https://claude.ai/customize/connectors' }, // the page that Claude's own help sends one to: https://claude.com/docs/connectors/custom/add-unlisted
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

// Words that stick out of the box around them, that are cut off, or that lie on other words. Not in the pictures, and not where a line is meant to end in dots.
function misfits() {
  const found = [], taken = [], walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode, words = node.data.trim().slice(0, 40), el = node.parentElement;
    if (!words || !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) || el.closest('.sr, .skip, .hero-frame, svg, .read a, option, noscript')) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const at of range.getClientRects()) {
      if (at.left < -1 || at.right > innerWidth + 1) found.push(`“${words}” leaves the page`);
      for (let box = el; box !== document.body; box = box.parentElement) {
        const { overflow, overflowX, backgroundColor, borderLeftWidth, display } = getComputedStyle(box);
        if (overflowX === 'auto') break; // a row that one can push sideways
        if (display === 'inline' || (overflow === 'visible' && backgroundColor === 'rgba(0, 0, 0, 0)' && borderLeftWidth === '0px')) continue;
        const edge = box.getBoundingClientRect();
        if (at.left < edge.left - 1 || at.right > edge.right + 1 || at.top < edge.top - 1 || at.bottom > edge.bottom + 1) found.push(`“${words}” sticks out of ${box.className || box.localName}`);
      }
      const middle = { left: at.left, right: at.right, top: at.top + at.height * .3, bottom: at.bottom - at.height * .3 }; // lines may be set close, letters may not touch
      for (const other of taken) if (other.node !== node && middle.left < other.right - 1 && middle.right > other.left + 1 && middle.top < other.bottom && middle.bottom > other.top) found.push(`“${words}” lies on “${other.words}”`);
      taken.push({ node, words, ...middle });
    }
  }
  return [...new Set(found)];
}

// ---------- The first screen ----------

const drawn = (page, subject) => page.waitForFunction((it) => document.documentElement.dataset.ready === it, subject);
const said = (page, asks) => page.waitForFunction((words) => document.querySelector('.question').textContent === words, asks);
const boxOf = (page, subject) => page.locator(`.hero-frame[data-of=${subject}]`);

// Where the line in the box has come to rest, in hundredths of the way across.
const rests = (line, below = 100) => line.evaluate((range, below) => new Promise((done) => {
  let was = range.value, since = performance.now();
  requestAnimationFrame(function look(now) {
    if (range.value !== was) [was, since] = [range.value, now];
    if (was < below && now - since > 400) done(Number(was));
    else requestAnimationFrame(look);
  });
}), below);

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

  // One subject after the other, as they stand in the row, with less motion asked for: so the line stands at its place at once. Without that, all of it comes last.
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
const LISTS = ['Key points', 'Sources'], list = (page, name) => running(page).locator('summary', { hasText: name }); // the long ones, on the last card

// Presses the first of these in the open step that can be used, where the mouse finds it, with the page scrolled so that it stands at a height of the window. What is there before is marked, so that one can tell what comes up.
async function pressFirst(page, these, high) {
  const at = await page.evaluate(([these, high]) => {
    const lesson = document.querySelector('.lesson iframe:not([hidden])'), step = lesson.contentDocument.querySelector('.step[data-state=now]');
    const one = [...step.querySelectorAll(these)].find((each) => each.checkVisibility() && !each.matches(':disabled, [aria-disabled=true]'));
    if (!one) return null;
    for (const part of step.querySelectorAll('h2, .q')) part.dataset.old = '';
    const middle = () => { const { left, top } = lesson.getBoundingClientRect(), its = one.getBoundingClientRect(); return [left + its.left + its.width / 2, top + its.top + its.height / 2]; };
    scrollBy({ top: middle()[1] - high, behavior: 'instant' });
    return middle();
  }, [these, high]);
  if (at) await page.mouse.click(...at);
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
  return page.evaluate((what) => {
    const lesson = document.querySelector('.lesson iframe:not([hidden])'), main = lesson.contentDocument.querySelector('main'), step = main.querySelector('.step[data-state=now]');
    const part = [...step.querySelectorAll(what)].find((each) => !('old' in each.dataset));
    if (!part) return null;
    const { top } = lesson.getBoundingClientRect(), its = part.getBoundingClientRect(), from = Math.round(top + its.top), to = Math.round(top + its.bottom), under = document.querySelector('.top').offsetHeight;
    return { step: step.id, words: part.innerText.replace(/\s+/g, ' ').slice(0, 50), from, to, whole: from >= under && (to <= innerHeight || from <= under + 14), spare: lesson.clientHeight > 785 ? lesson.clientHeight - main.offsetHeight : 0 };
  }, what);
}

const lessons = () => {
  for (const [subject, one] of Object.entries(LESSONS)) {
    const name = one.page.match(/^lessons\/(\w+)\.html$/)[1];

    it(`what the page says about the ${name} lesson is so`, async () => {
      const said = await read(`lessons/${name}-words.js`), { brief: { sources }, lesson, media } = JSON.parse(said.slice(said.indexOf('{'), said.lastIndexOf('}') + 1)), sites = new Set(sources.map(({ url }) => domainOf(url)));
      assert.deepEqual([one.title, one.goal, one.steps, one.sources, one.sites], [lesson.topic, lesson.goal, lesson.blocks.length, sources.length, sites.size]);
      assert.ok(sources.length >= BRIEF_LIMITS.sources[0] && sites.size >= BRIEF_LIMITS.domains);
      for (const { title, url } of one.read) assert.ok(sources.some((source) => source.title === title && source.url === url), title);
      const credits = await read('lessons/photos.txt'), photos = Object.values(media).filter((photo) => photo?.src);
      for (const { src, page, license } of photos) assert.match(credits.split('\n\n').find((one) => one.startsWith(`${src}\n`) && one.includes(page) && one.includes(license)) ?? '', /Public domain|creativecommons\.org\/(licenses\/by|publicdomain\/zero)/, `no credit for ${src}`);
      const sent = await Promise.all([...['lesson.css', 'lesson.js', 'around.css', 'around.js', `${name}.html`, `${name}-words.js`].map(async (file) => gzipSync(await readFile(join(SITE, 'lessons', file))).length), ...photos.map(async ({ src }) => (await readFile(join(SITE, 'lessons', src))).length)]);
      assert.ok(Math.abs(sent.reduce((a, b) => a + b) / 1e6 - Number.parseFloat(one.size)) < .06, `it says ${one.size}`);
      assert.equal(one.size.includes('Python'), lesson.blocks.some(({ type }) => type === 'code'), `it says ${one.size}`);
    });

    check(`the ${name} lesson opens on a page of its own, light, and says the same`, { path: one.page, colorScheme: 'dark' }, async (page) => {
      const [, steps, minutes] = (await page.locator('.plan-h').innerText()).match(/(\d+) steps · about (\d+) min/);
      assert.deepEqual([Number(steps), Number(minutes)], [one.steps, one.minutes]);
      const [red] = await page.evaluate(() => getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g).map(Number));
      assert.ok(red > 200 || red < 1.01 && red > .9, `its paper is dark: ${red}`);
      assert.equal(await page.locator('.around').getByRole('link', { name: 'Get learn' }).evaluate((a) => a.href), `${site.address}#install`);
      const photo = page.locator('.photo img').first();
      if (await photo.count()) assert.ok(await photo.evaluate(async (img) => { await img.decode(); return img.naturalWidth > 300; }));
    });
  }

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

  check('the row under the first picture brings its lesson along', { loses: true }, async (page) => {
    await page.route('**/hero/scenes/**', (route) => route.abort()); // the drawings, which this does without
    for (const { subject } of SUBJECTS.toReversed()) {
      await page.locator(`.subjects [data-subject=${subject}]`).dispatchEvent('click'); // the row itself shows once a drawing is there
      assert.deepEqual([await page.locator('[data-fact=ask]').textContent(), await page.locator('.which [aria-pressed=true]').getAttribute('data-lesson'), await page.locator('.go .btn').getAttribute('href'), await page.locator('.lesson img').getAttribute('src')], [LESSONS[subject].ask, subject, `${LESSONS[subject].page}#go`, LESSONS[subject].picture]);
    }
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
      assert.deepEqual([await page.locator('.cue').innerText(), await page.locator('.go .btn').innerText(), await page.locator('#heard').textContent(), await page.locator('.lesson iframe').count()], [LOADS, LOADS, LOADS, 1]);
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
    assert.deepEqual([await page.locator('.lesson iframe').count(), await page.locator('.cue').innerText()], [0, START], 'another picked meanwhile');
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
    assert.match(await page.locator('body').innerText(), new RegExp(`for your own chat\\.\\s+Get learn\\s+${LOADS}$`));
    fail();
    await page.getByText('This lesson did not load.').waitFor();
    assert.equal(await page.getByText(LOADS).isVisible(), false);
    await page.unroute('**/lessons/lesson.js');
    await page.getByRole('link', { name: 'Try again' }).click();
    await page.locator('.plan-h').waitFor();
    assert.equal(await page.getByText('did not load').isVisible(), false);
  });

  check('without scripts a lesson’s own page says what it needs', { path: LESSONS.biology.page, javaScriptEnabled: false }, async (page) => {
    assert.match(await page.locator('body').innerText(), /^learn\s+A real lesson[^]*This lesson did not load\. It needs scripts, and a connection\. Try again Back to the page$/);
  });

  for (const [subject, { title }] of Object.entries(LESSONS)) {
    check(`in “${title}” each step, question and answer comes up whole, wherever its button was`, { viewport: { width: 1280, height: 720 } }, async (page) => {
      await page.locator(`.which [data-lesson=${subject}]`).click();
      await page.locator('.go .btn').click();
      await running(page).locator('.step[data-state=now] h2').waitFor();
      const highs = [120, 610, 300, 680, 480], end = subject === SUBJECTS[0].subject ? /recap$/ : /(review|recap)$/, main = '.acts [data-primary]', wrong = new Set(), look = (came) => { if (!came.whole || came.spare > 31) wrong.add(came); };
      let came = await cameUp(page, 'h2');
      for (let n = 0; !end.test(came.step); n++) { // the first one to its last card, the others until what was missed comes back
        assert.ok(n < 99, `it does not get on from “${came.words}”`);
        look(came);
        const high = highs[n % highs.length];
        if (n % 2 && await pressFirst(page, '.opt:has(:enabled)', high) && await pressFirst(page, main, high)) look(await cameUp(page, '.band')); // every other one is answered, the rest are skipped
        assert.ok(await pressFirst(page, main, high) || await pressFirst(page, '.acts button', high), `nothing leads on from “${came.words}”`);
        came = await cameUp(page, 'h2, .q') ?? came;
      }
      look(came);
      assert.deepEqual([...wrong], []);
    });
  }

  check('in a low window the row “How sure?” and the next part of a picture come up in sight too', { viewport: { width: 1366, height: 650 } }, async (page) => {
    await page.locator('.go .btn').click();
    await running(page).locator('.step[data-state=now] h2').waitFor();
    if (!await pressFirst(page, '.opt:has(:enabled)', 480)) { // the first card only says where it goes
      await pressFirst(page, '.acts [data-primary]', 480);
      await cameUp(page, 'h2');
      assert.ok(await pressFirst(page, '.opt:has(:enabled)', 480), 'no question comes');
    }
    const sure = await cameUp(page, '.sure:not([hidden])');
    assert.ok(sure?.whole, `“How sure?” stands at ${sure?.from} to ${sure?.to}`);
    await goTo(page, 'Step 4'); // its photo folds away before the last part, and what follows moves up
    const next = '.step[data-state=now] .acts [data-primary]', leads = () => running(page).locator(next).innerText();
    await running(page).locator('.step[data-state=now] [aria-current=step]').waitFor();
    for (let was = ''; /^Next/.test(await leads());) {
      assert.ok(await pressFirst(page, '.acts [data-primary]', 300));
      const part = await cameUp(page, '[aria-current=step]');
      assert.ok(part.whole && part.words !== was, `“${part.words}” stands at ${part.from} to ${part.to}`);
      was = part.words;
    }
  });

  check('each one starts in its frame at its first step, goes on to the next, and is still there after another', { reducedMotion: 'reduce' }, async (page) => {
    const which = page.locator('.which'), box = page.locator('.lesson');
    assert.equal(await which.getByRole('button').count(), Object.keys(LESSONS).length);
    for (const [subject, one] of Object.entries(LESSONS)) {
      await which.locator(`[data-lesson=${subject}]`).click();
      assert.equal(await page.locator('[data-fact=ask]').innerText(), one.ask);
      assert.deepEqual(await page.locator('.read a:visible').evaluateAll((links) => links.map(({ href, target, rel }) => [href, target, rel])), one.read.map(({ url }) => [url, '_blank', 'noopener']));
      await page.locator('.go .btn').click();
      const frame = box.locator('iframe:visible').contentFrame(), title = frame.locator('.step[data-state=now] h2');
      await title.waitFor();
      const first = await title.innerText();
      await page.waitForFunction(() => { const inside = document.activeElement.contentDocument?.activeElement.getBoundingClientRect(), { top } = document.activeElement.getBoundingClientRect(); return inside && inside.top + top > 61 && inside.bottom + top < innerHeight; });
      assert.ok(await page.locator('.own').isVisible() && !await page.locator('.go').isVisible());
      await frame.locator('.step[data-state=now]').getByRole('button', { name: /^(Skip|Continue)/ }).click();
      await frame.locator('.step[data-state=now]').getByRole('button', { name: /^(Skip|Continue|Sure|Next)/ }).first().waitFor();
      const [scrolls, tall] = await box.locator('iframe:visible').evaluate((e) => { const { scrollHeight, scrollWidth } = e.contentDocument.documentElement; return [scrollHeight > e.clientHeight || scrollWidth > e.clientWidth, e.clientHeight]; });
      assert.ok(!scrolls && tall < 1300, `${one.title} (“${first}”) scrolls inside its frame, or the frame is ${tall} high`);
    }
    await which.getByRole('button').first().click();
    assert.equal(await box.locator('iframe:visible').count(), 1);
    assert.equal(await box.locator('iframe').count(), Object.keys(LESSONS).length, 'the others are kept');
  });

  check('who picks another lesson finds the row where it was, however high the one before', { reducedMotion: 'reduce' }, async (page) => {
    for (const [width, height, plays] of [[1366, 650, true], [820, 1180, true], [390, 844, false]]) {
      await page.setViewportSize({ width, height });
      await afresh(page);
      await page.evaluate(() => { document.documentElement.style.overflowAnchor = 'none'; }); // not every browser keeps the place by itself
      if (plays) {
        await page.locator('.go .btn').click();
        await goTo(page, 'Recap');
        for (const name of LISTS) await list(page, name).click();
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
      assert.equal(Math.max(...highs) - Math.min(...highs) > 2000, plays, `the lessons were ${highs} high`);
    }
  });

  check('what is opened and closed again leaves no blank under the lesson, and does not lose who closes it', { reducedMotion: 'reduce' }, async (page) => {
    const high = async () => {
      await page.evaluate(frame);
      return page.evaluate(() => { const lesson = document.querySelector('.lesson iframe:not([hidden])'); return [lesson.clientHeight, lesson.contentDocument.querySelector('main').offsetHeight]; });
    };
    const opensAndCloses = async (one, what) => {
      const was = await high();
      await one.click();
      const [tall, lesson] = await high();
      assert.ok(tall > was[0] + 100 && tall >= lesson, `${what} did not open: ${was} → ${tall}, ${lesson}`);
      await one.click();
      assert.deepEqual(await high(), was, what);
    };
    for (const [subject, { title }] of Object.entries(LESSONS)) {
      await page.locator(`.which [data-lesson=${subject}]`).click();
      await page.locator('.go .btn').click();
      await goTo(page, 'Recap');
      for (const name of LISTS) await opensAndCloses(list(page, name), `${name} of “${title}”`);
      // from far down in it, with the keyboard
      const sources = list(page, 'Sources');
      await sources.press('Enter');
      await page.evaluate(frame);
      await sources.evaluate((one) => { const { top } = frameElement.getBoundingClientRect(); parent.scrollBy({ top: top + one.getBoundingClientRect().top + 600, behavior: 'instant' }); });
      await page.keyboard.press('Enter');
      await page.evaluate(stands, 3);
      const { y } = await sources.boundingBox();
      assert.ok(y > 61 && y < 800 - 30, `the sources of “${title}” are closed, at ${y}`);
    }
    await page.locator('.which [data-lesson=biology]').click();
    await goTo(page, 'Step 4'); // one that is higher than the picture of the lesson
    for (const name of ['Settings', 'Ask']) await opensAndCloses(running(page).getByRole('button', { name }).first(), name);
  });

  check('the space bar turns the page from inside a lesson too, and still presses what it is on', { reducedMotion: 'reduce' }, async (page) => {
    await page.locator('.go .btn').click();
    await running(page).locator('.step[data-state=now] h2').waitFor();
    const from = await page.evaluate(stands, 3);
    for (const [key, least, most] of [['Space', 500, 800], ['Space', 1000, 1600], ['Shift+Space', 500, 800], ['Shift+Space', 0, 0]]) {
      await page.keyboard.press(key);
      const by = await page.evaluate(stands, 3) - from;
      assert.ok(by >= least && by <= most, `${key}: the page stands ${by} further down`);
    }
    const step = running(page).locator('.step[data-state=now]'), choice = step.locator('.opt input').nth(1), ask = step.getByRole('button', { name: 'Ask' });
    for (const [one, says] of [[choice, () => choice.isChecked()], [ask, async () => await ask.getAttribute('aria-expanded') === 'true']]) {
      await one.focus();
      const at = await page.evaluate(stands, 3);
      assert.equal(await says(), false);
      await page.keyboard.press('Space');
      assert.deepEqual([await says(), await page.evaluate(stands, 3)], [true, at]);
    }
  });

  for (const { page: path, size, title } of Object.values(LESSONS)) {
    if (size.includes('Python')) check(`a program runs in “${title}”`, { path: `${path}#go`, reducedMotion: 'reduce' }, async (page) => {
      const step = page.locator('.step[data-state=now]'), program = step.locator('.code-edit'), guess = step.locator('.code-guess');
      while (!await program.count()) {
        await step.getByRole('button', { name: /^(Skip|Continue)/ }).first().click();
        await page.evaluate(frame);
      }
      if (await guess.count()) await guess.fill('20');
      await step.getByRole('button', { name: /^Run/ }).click();
      await step.getByText('20', { exact: true }).last().waitFor();
    });
  }

  check('the whole lesson at once has no scroll bar of its own, its numbers go to their steps, and its own page opens beside it', {}, async (page, t, context) => {
    await page.locator('.go .btn').click();
    await running(page).getByRole('button', { name: 'Settings' }).click();
    await running(page).getByText('The whole lesson').click();
    await page.waitForFunction(() => { const { clientHeight, contentDocument } = document.querySelector('.lesson iframe'); return clientHeight > 3000 && contentDocument.documentElement.scrollHeight <= clientHeight; });
    for (const number of [5, 2]) {
      await goTo(page, `Step ${number}`);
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
    await page.getByRole('link', { name: 'Get learn' }).tap();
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

// ---------- The whole page ----------

const wholePage = () => {
  for (const [name, widths] of Object.entries({ phones: [320, 359, 360, 390, 430, 460, 461, 640], tablets: [641, 700, 701, 740, 768, 820, 860, 861], computers: [1024, 1159, 1160, 1280, 1440, 1920] })) {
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
    assert.deepEqual(await page.locator('.back, .fig').evaluateAll((drawings) => [...new Set(drawings.map((one) => getComputedStyle(one).backgroundColor))]), ['rgb(255, 255, 255)']);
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
    const hidden = await page.evaluate(() => [...document.querySelectorAll('main > :not(.hero-first) *')].filter((el) => el.checkVisibility() && getComputedStyle(el).opacity !== '1').map((el) => el.outerHTML.slice(0, 80)));
    assert.deepEqual(hidden, []);
    for (const stroke of await page.locator('.arrives:is(.marked, .grow)').all()) assert.match(await stroke.evaluate((el) => getComputedStyle(el).backgroundSize), /^100% /);
  });

  check('with less motion asked for, nothing on the page moves by itself', { reducedMotion: 'reduce' }, async (page) => {
    await through(page);
    await page.locator('.plate button').nth(3).click();
    await page.locator('.which button').nth(1).click();
    await page.locator('.questions summary').first().click();
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), 'auto');
  });

  check('all words stand out enough from what is behind them', { reducedMotion: 'reduce' }, async (page) => {
    const weak = await page.evaluate(() => {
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
    });
    assert.deepEqual(weak, []);
  });

  for (const width of [360, 1280]) {
    check(`without scripts everything can be read at ${width}, and nothing is a dead end`, { javaScriptEnabled: false, viewport: { width, height: 800 } }, async (page) => {
      const kit = await page.locator('.kit').innerText(), all = await page.locator('main').innerText(), first = LESSONS[SUBJECTS[0].subject];
      for (const { tab, copies, windows, opens, says } of Object.values(WAYS)) {
        for (const text of [tab, copies, windows, says]) assert.ok(!text || kit.includes(text), `not there to read: ${text}`);
        if (opens) assert.ok(await page.locator('.kit .btn:visible').evaluateAll((links, to) => links.some((link) => link.getAttribute('href') === to), opens), `no button for ${tab}`);
      }
      for (const text of [first.ask, `${first.sources} sources from ${first.sites} sites`, ...first.read.map(({ title }) => title), `and ${first.sources - first.read.length} more`, 'how tides work', 'how Python lists work']) assert.ok(all.includes(text), `not there to read: ${text}`);
      assert.equal(await page.locator('.ways-in .all-ways:visible').getAttribute('href'), '#install');
      assert.equal(await page.locator('button:visible, select:visible, [data-start].btn:visible').count(), 0, 'no buttons that do nothing');
      assert.ok(await page.locator('.hero-frame:not([hidden]) .book img').isVisible());
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('main *')].filter((el) => el.checkVisibility() && getComputedStyle(el).opacity === '0').length), 0);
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

  it('the numbers in the words are true', () => {
    const words = html.replace(/<svg.*?<\/svg>/gs, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), first = LESSONS[SUBJECTS[0].subject];
    assert.ok(words.includes(`It needs at least ${BRIEF_LIMITS.sources[0]} from ${BRIEF_LIMITS.domains} sites, or it makes no lesson.`));
    assert.match(ours.engines.node, /^>=20\.6\.0$/, NODE);
    assert.equal(ours.license, 'MIT');
    assert.equal(Object.keys(WAYS).length, 8, 'it says eight ways');
    for (const [name, value] of Object.entries({ ask: first.ask, sources: first.sources, sites: first.sites, more: first.sources - first.read.length, steps: first.steps, minutes: first.minutes, size: first.size })) assert.ok(html.includes(` data-fact="${name}">${value}<`), `the page says something else for ${name} before its scripts run`);
  });

  it('a browser is told to load nothing from anywhere else, but Python for the lessons that run some', async () => {
    const policy = (page) => Object.fromEntries(page.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1].split('; ').map((rule) => [rule.split(' ')[0], rule.split(' ').slice(1)]));
    const home = policy(html);
    assert.deepEqual(home['default-src'], ["'self'"]);
    for (const [name, from] of Object.entries(home)) assert.ok(from.length === 1 && ["'self'", "'none'"].includes(from[0]), `${name} ${from}`);
    for (const { page } of Object.values(LESSONS)) {
      const rules = policy(await read(page)), runs = (await read(page.replace('.html', '-words.js'))).includes('"type":"code"');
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
    describe('The lessons', { concurrency: 3 }, lessons);
    describe('One’s own topic, and copying', { concurrency: 1 }, ownTopic); // there is one clipboard
    describe('Install', { concurrency: 3 }, install);
    describe('The whole page', { concurrency: 3 }, wholePage);
  });
});
