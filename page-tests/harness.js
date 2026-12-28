// The stand-in host the page tests share (npm run test:host runs every page-tests/host*.js file).
//
// Shows the lesson inside a stand-in MCP Apps host, as a chat app would: the real server (over stdio) gives the UI
// resource and the teach result, the resource runs in a sandboxed iframe (scripts only, no same origin), and the
// ext-apps AppBridge here in Node is the host on the other end of postMessage. Needs Playwright and its Chromium,
// which are not dependencies of the package: it looks for them locally, then in the global npm folder.
import { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { pressApart } from './apart.js';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';
import { AppBridge } from '@modelcontextprotocol/ext-apps/app-bridge';
import { PYTHON } from '../src/page/python.js';

function playwright() {
  const require = createRequire(import.meta.url);
  try {
    return require('playwright');
  } catch {
    const global = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim();
    return createRequire(join(global, 'noop.js'))('playwright');
  }
}
const { chromium } = playwright();

const SERVER = fileURLToPath(new URL('../src/server.js', import.meta.url));
export const load = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
export const HOST = 'https://host.test/';
// A 1×1 PNG, to answer image requests with.
export const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==', 'base64');
export const FRAME = 'https://sandbox.test/lesson.html';
// SHOTS=<a folder of your own> npm run test:host also saves screenshots of what some tests see there, at twice the pixels.
export const SHOTS = process.env.SHOTS;

// The host page: one sandboxed frame, this wide. What the frame posts goes to Node; Node's messages go in with
// postMessage.
const hostPage = (width) => `<!doctype html><html><body style="margin:0">
<iframe id="f" src="${FRAME}" sandbox="allow-scripts" style="display:block;width:${width}px;height:1600px;border:0"></iframe>
<script>
const f = document.getElementById('f');
window.addEventListener('message', (e) => { if (e.source === f.contentWindow) __toNode(JSON.stringify(e.data)); });
window.__send = (m) => f.contentWindow.postMessage(m, '*');
</script></body></html>`;

let client, tmp, browser, resource, csp;
export const results = {};

// Starts the server and the browser for one test file, and teaches the example lessons it names (docs/examples) once.
// When no test in the file matches --test-name-pattern, node:test runs the after hook without waiting for the before
// hook: so after waits for what before started, then closes it.
export function useHost(examples = ['quicksort', 'balisong-y2k']) {
  let started;
  before(() => (started = (async () => {
    tmp = await mkdtemp(join(tmpdir(), 'learn-host-'));
    client = new Client({ name: 'learn-host-test', version: '0.0.0' });
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [SERVER], env: { ...getDefaultEnvironment(), TMPDIR: tmp, LEARN_DATA_DIR: join(tmp, 'research') } }));
    // The page at the address the tools name, as a host reads it.
    const { tools } = await client.listTools();
    const r = await client.readResource({ uri: tools.find((t) => t.name === 'teach')._meta.ui.resourceUri });
    resource = r.contents[0].text;
    csp = r.contents[0]._meta.ui.csp;
    for (const name of examples) {
      const ex = await load(name);
      const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
      assert.notEqual(saved.isError, true, saved.content?.[0]?.text);
      const taught = await client.callTool({ name: 'teach', arguments: { research: saved.structuredContent.research, lesson: ex.lesson } });
      assert.notEqual(taught.isError, true, taught.content?.[0]?.text);
      results[name] = { args: { research: saved.structuredContent.research, lesson: ex.lesson }, result: taught };
    }
    // Scrollbars show and take room, as on Windows (Playwright hides them unless told not to): a frame shorter than
    // its page loses 15px of width to one.
    browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'], ignoreDefaultArgs: ['--hide-scrollbars'] });
    await pressApart(browser);
  })()));

  after(async () => {
    await started?.catch(() => {}); // a failure to start is the before hook's to report
    await browser?.close();
    await client?.close();
    if (tmp) await rm(tmp, { recursive: true, force: true });
  });
}
export { client, browser, resource };

// A CSP header built from what the resource declares, as a host would serve the frame: inline code (the page is one
// file), plus only the declared domains for fetches and media.
function cspHeader() {
  const extra = (list) => (list ?? []).join(' ');
  return [
    "default-src 'none'",
    `script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob: ${extra(csp.resourceDomains)}`,
    "style-src 'unsafe-inline'",
    `font-src data: ${extra(csp.resourceDomains)}`,
    `img-src data: blob: ${extra(csp.resourceDomains)}`,
    `media-src blob: data: ${extra(csp.resourceDomains)}`,
    `connect-src ${extra(csp.connectDomains)}`,
    "worker-src blob:",
  ].join('; ');
}

// Each frame's wait for its chat's answer (steady).
const answered = new WeakMap();

// Opens the host with these capabilities and connects the bridge. Returns the tab, the frame and the bridge, plus
// what the page told the host, and setContext(changes), which changes the host context as a chat would. width: the
// frame's width; height: the one height a chat keeps the frame at, saying nothing of it, whatever the page asks for;
// touch: a touch screen, as on a phone; page: the page in the frame, if not the lesson page;
// dots: how many of the screen there are to a pixel.
export async function openHost(capabilities, hostContext = { displayMode: 'inline', availableDisplayModes: ['inline'] }, { width = 760, height = null, touch = false, page = resource, dots = SHOTS ? 2 : 1, clock = null } = {}) {
  // The window holds the whole frame, as a host's does: the browser loads no photo that is off the screen.
  const tab = await browser.newPage({ viewport: { width: Math.max(800, width), height: 1000 }, deviceScaleFactor: dots, reducedMotion: 'reduce', hasTouch: touch, ...(clock ? { timezoneId: clock.zone } : {}) });
  if (clock) await tab.clock.install({ time: new Date(clock.now) }); // the day and the hour a page works with, there, and not this machine's
  const seen = { errors: [], requests: [], context: [], messages: [], links: [], files: [], violations: [], sizes: [] };
  tab.on('pageerror', (e) => seen.errors.push(String(e)));
  tab.on('console', (m) => {
    if (m.type() === 'error') seen.errors.push(m.text());
    if (/Content Security Policy/.test(m.text())) seen.violations.push(m.text());
  });
  tab.on('request', (req) => seen.requests.push(req.url()));
  await tab.route(HOST, (route) => route.fulfill({ contentType: 'text/html', body: hostPage(width) }));
  await tab.route(FRAME, (route) => route.fulfill({ contentType: 'text/html', body: page, headers: { 'content-security-policy': cspHeader() } }));

  const transport = { async start() {}, async send(m) { await tab.evaluate((msg) => window.__send(msg), m); }, async close() {} };
  await tab.exposeBinding('__toNode', (_src, json) => transport.onmessage?.(JSON.parse(json)));
  const bridge = new AppBridge(null, { name: 'host test', version: '0.0.0' }, capabilities, { hostContext });

  // The frame's height, as a chat sets it: inline, the height the page asks for (seen.sizes), up to the cap the host
  // context names (containerDimensions.maxHeight), with the rest clipped; in fullscreen, the whole tab. A test of a slow
  // chat keeps it from doing so (seen.held), and gives the frame its heights itself.
  let context = hostContext;
  let fitting = null; // done once the frame has the last height given
  const fit = () => {
    const asked = seen.sizes.at(-1);
    const px = context.displayMode === 'fullscreen' ? tab.viewportSize().height : (height ?? Math.min(asked ?? Infinity, context.containerDimensions?.maxHeight ?? Infinity));
    if (px === Infinity || seen.held) return;
    // A size can arrive as the test closes the tab.
    fitting = tab.evaluate((h) => (document.getElementById('f').style.height = `${h}px`), px).catch(() => {});
  };
  bridge.addEventListener('sizechange', ({ height: asked }) => {
    if (asked === undefined) return;
    seen.sizes.push(asked);
    fit();
  });
  const setContext = (changes) => {
    context = { ...context, ...changes };
    bridge.setHostContext(context);
    fit();
  };
  seen.modes = [];
  bridge.onrequestdisplaymode = async ({ mode }) => {
    seen.modes.push(mode);
    setContext({ displayMode: mode });
    return { mode };
  };
  bridge.onupdatemodelcontext = async (p) => {
    seen.context.push(p.content.map((c) => c.text).join(''));
    return {};
  };
  bridge.onmessage = async (p) => {
    seen.messages.push(p.content.map((c) => c.text).join('\n'));
    return {};
  };
  bridge.onopenlink = async (p) => {
    seen.links.push(p.url);
    return {};
  };
  bridge.ondownloadfile = async (p) => {
    seen.files.push(p.contents[0].resource);
    return {};
  };
  // A chat that lets a page ask the server hands on what it asks for (seen.read).
  seen.read = [];
  seen.refuse = null; // what a chat that offers it does with it all the same: 'fails', 'hangs', or so many milliseconds that it takes
  if (capabilities.serverResources) {
    bridge.onreadresource = async (p) => {
      seen.read.push(p.uri);
      if (seen.refuse === 'fails') throw new Error('not allowed');
      if (seen.refuse === 'hangs') return new Promise(() => {});
      if (seen.refuse > 0) await new Promise((go) => setTimeout(go, seen.refuse));
      return client.readResource(p);
    };
  }
  // And one that lets it call tools (seen.called).
  seen.called = [];
  if (capabilities.serverTools) {
    bridge.oncalltool = (p) => {
      seen.called.push(p.name);
      return client.callTool(p);
    };
  }
  const initialized = new Promise((resolve) => (bridge.oninitialized = resolve));
  await bridge.connect(transport);
  await tab.goto(HOST);
  const quiet = new Promise((_, reject) => setTimeout(() => reject(new Error(`the lesson never finished the MCP Apps handshake: ${seen.errors.concat(seen.violations).join(' | ') || 'no error shown'}`)), 15000));
  await Promise.race([initialized, quiet]);
  const frame = tab.frames().find((f) => f.url() === FRAME);
  // In a chat that answers, the page has to have asked first, for the height it has now.
  answered.set(frame, async () => {
    const asks = async () => [await frame.evaluate(() => Math.ceil(document.documentElement.getBoundingClientRect().height)), seen.sizes.at(-1)];
    if (context.displayMode === 'inline' && !seen.held) await until(asks, ([has, asked]) => asked === has, 'the page to ask for the height it has');
    await fitting;
  });
  return { tab, frame, bridge, seen, setContext };
}


export const msg = (frame) => frame.evaluate(() => (document.getElementById('msg').hidden ? '' : document.getElementById('msg').textContent));
export const until = async (fn, ok, what, ms = 10000) => {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) {
    last = await fn();
    if (ok(last)) return last;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`timed out waiting for ${what}; last: ${JSON.stringify(last)}`);
};
// The open step, its one primary button, and the button's label.
export const now = (frame) => frame.locator('.step[data-state="now"]');
export const primary = (frame) => now(frame).locator('[data-primary]');
export const label = async (frame) => (await primary(frame).locator('.go-label').textContent()).trim();
// The main button, pressed once the frame has the height the page asked for: as the frame changes, a press can miss.
export async function press(frame) {
  await answered.get(frame)?.();
  await primary(frame).click();
}
// Checks the answer on a card, the open one if none is named, saying how sure: 'Not sure', 'Think so', which is picked
// already, or 'Sure'.
export async function checkAs(frame, sure, card = now(frame)) {
  await answered.get(frame)?.();
  const choice = card.locator('.sure').getByRole('radio', { name: sure, exact: true });
  if (sure === 'Think so') assert.ok(await choice.isChecked(), 'Think so is picked already');
  else await choice.check();
  await card.locator('[data-primary]').click();
}
export const opened = (frame) => until(() => frame.evaluate(() => ({ hidden: document.getElementById('msg').hidden, msg: document.getElementById('msg').textContent })), (s) => s.hidden, 'the lesson to open');
// The page as it sits in the host, down to the end of what it shows, saved when SHOTS names a folder.
export async function shoot(tab, frame, name) {
  if (!SHOTS) return;
  await steady(frame); // the frame has the height the page last asked for
  // Clicks scroll the host to reach a button; the shot starts at the top of the frame.
  await tab.evaluate(() => scrollTo(0, 0));
  await frame.evaluate(() => scrollTo(0, 0));
  const box = await tab.locator('#f').boundingBox();
  const bottom = await frame.evaluate(() => Math.max(...[...document.querySelectorAll('#nb > *')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect().bottom)));
  await tab.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true, clip: { ...box, height: Math.min(box.height, Math.ceil(bottom) + 24) } });
}
// The frame as the student sees it, from its top to the end of the page, with the pointer off the card.
export async function snap(tab, frame) {
  await tab.evaluate(() => scrollTo(0, 0));
  await frame.evaluate(() => scrollTo(0, 0));
  await tab.mouse.move(0, 0);
  return tab.screenshot({ fullPage: true, clip: await tab.locator('#f').boundingBox() });
}
// A sheet of them in one picture, saved where SHOTS says: columns this wide (one width, or one for each), each a list of
// { name, png }, under their names.
export async function saveSheet(name, columns, width) {
  const widths = columns.map((_, i) => [width].flat()[i] ?? width);
  const page = await browser.newPage({ viewport: { width: widths.reduce((all, w) => all + w + 24, 24), height: 600 } });
  try {
    const cell = (shot) => `<figure><figcaption>${shot.name}</figcaption><img src="data:image/png;base64,${shot.png.toString('base64')}"></figure>`;
    await page.setContent(`<!doctype html><style>
body { margin: 0; padding: 24px; background: #6B6B6B; display: flex; align-items: flex-start; gap: 24px; } div { flex: none; }
figure { margin: 0 0 24px; } figcaption { font: 600 15px/28px sans-serif; color: #FFFFFF; } img { display: block; width: 100%; }
</style>${columns.map((shots, i) => `<div style="width: ${widths[i]}px">${shots.map(cell).join('')}</div>`).join('')}`);
    await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
  } finally {
    await page.close();
  }
}
export const at = (frame) => now(frame).getAttribute('id');
// A step's row in Contents (step-<id> for a block's), which is drawn whether or not it shows, and how that step went, as
// its row has it in full: the tooltip's last line, after the step's name and what it is for. Nothing for the step you are
// on, whose row says "You are here".
export const rowOf = async (frame, step) => frame.locator(`#map-list [data-step="${step.replace(/^step-/, '')}"]`);
export const went = async (frame, step) => (await rowOf(frame, step)).evaluate((row) => row.title.split('\n').slice(row.querySelector('.s') ? 2 : 1).join('\n'));
// The recap as it reads: its count of the questions; under each list's title its rows, each as the step's number and
// name, what the student did there and the word of its mark, with how many more there are; and its main button.
export const recapOf = (frame) =>
  frame.locator('#step-recap').evaluate((card) => {
    const words = (el) => el?.textContent.replace(/\s+/g, ' ').trim() ?? '';
    const rows = (ul) => [...ul.querySelectorAll('.btn-row')].map((row) => [`${words(row.querySelector('.n'))}. ${words(row.querySelector('.t'))}`, words(row.querySelector('.caption')), words(row.querySelector('.result'))].filter(Boolean).join(' | '));
    return {
      tally: words(card.querySelector('.tally')),
      lists: Object.fromEntries([...card.querySelectorAll('.look-again ul')].map((ul) => [words(ul.previousElementSibling), [...rows(ul), ...(ul.nextElementSibling?.matches('p') ? [words(ul.nextElementSibling)] : [])]])),
      main: words(card.querySelector('[data-primary] .go-label')),
    };
  });
// What the page says aloud next, once the browser has drawn: the step you are on, how a check went.
export const said = (frame) => until(() => frame.locator('#announce').textContent(), Boolean, 'the page to say something');
// The Next line as it reads: "Next", the step's number and its name. Null where it does not show.
export const nextLine = (frame) =>
  frame.evaluate(() => {
    const line = document.getElementById('next');
    return line.getClientRects().length ? line.innerText.replace(/\s+/g, ' ').trim() : null;
  });
// In the page: waits until it has stopped moving. What the page does in answer to a change (a resize, a new style, a
// part that grows) is done by the end of the next frame it draws, where its resize handlers and observers run. So this
// waits for a frame to be drawn, and goes on while each one moves something: the frame's size, the scroll, the page's
// height, whether the steps' names are out, or the place of the column, the steps beside the card, their lists (and how far
// they are scrolled) or the open card.
export async function stopped() {
  const where = (e) => {
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return [r.left, r.top, r.width, r.height, e.scrollTop];
  };
  const layout = () =>
    JSON.stringify([
      innerWidth,
      innerHeight,
      scrollX,
      scrollY,
      document.documentElement.scrollHeight,
      document.getElementById('nb')?.dataset.outline ?? null,
      ...['nb', 'cols', 'ol-box', 'chips', 'step-map', 'cards'].map((id) => where(document.getElementById(id))),
      where(document.querySelector('.step[data-state="now"]')),
    ]);
  const drawn = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
  const end = performance.now() + 5000;
  for (let last = layout(); performance.now() < end; ) {
    await drawn();
    const now = layout();
    if (now === last) return;
    last = now;
  }
  throw new Error('the page was still moving after 5 seconds');
}
// Waits until nothing on the page moves by itself: the chat has given the frame the height the page asks for, and the page
// has stopped moving in it. What a test measures by its place, or presses there, is there from now on.
export async function steady(frame) {
  await answered.get(frame)?.();
  // A 3D model comes a moment after its card, and again a moment after it comes into view once more; one that is out of sight
  // may have given its drawing back, and is not waited for (rigview.js, build and give).
  await frame.evaluate(stopped);
  await until(() => frame.evaluate(() => [...document.querySelectorAll('.rig-stage:not([data-drawn])')].filter((s) => s.checkVisibility()).length), (n) => n === 0, 'the 3D model to be drawn');
  await frame.evaluate(stopped);
}
// Makes the frame this wide, as a chat column, a side panel or a phone would, and waits until the page has laid itself
// out for it: the frame is that wide inside, and the page has stopped moving.
export async function setWidth(tab, frame, px) {
  await tab.evaluate((w) => (document.getElementById('f').style.width = `${w}px`), px);
  await until(() => frame.evaluate(() => innerWidth), (w) => w === px, `the frame to be ${px}px wide`);
  await steady(frame);
}
// To the step after the open one (by 1) or the one before it (by -1), whatever path Continue takes, recording nothing:
// by the row beside the one you are on, down the side or, on a phone, in Contents. The review cards share one row, so
// where there are any it goes by the keys, Alt and an arrow.
async function beside(frame, by) {
  if (await frame.locator('#steps > [id$="-review"]').count()) {
    await frame.evaluate(() => document.activeElement?.blur());
    return frame.locator('body').press(by > 0 ? 'Alt+ArrowRight' : 'Alt+ArrowLeft');
  }
  const side = await frame.locator('#chips').isVisible();
  if (!side) await frame.locator('#segs').click();
  const steps = frame.locator(side ? '#chips .chip' : '#map-list .map-row');
  const k = await steps.evaluateAll((all) => all.findIndex((s) => s.getAttribute('aria-current') === 'step'));
  await steps.nth(k + by).click();
}
// To step k (0 is the goal, -1 the recap), as a student would: by its number, after a press on the end that counts it where
// the rail is cut short of it, or on a phone from Contents.
export async function toStep(frame, k) {
  await steady(frame);
  const side = await frame.locator('#chips').isVisible();
  if (!side && !(await frame.locator('#step-map').isVisible())) await frame.locator('#segs').click();
  const step = frame.locator(side ? '#chips .chip' : '#map-list .map-row').nth(k);
  while (!(await step.isVisible())) {
    const above = await step.evaluate((chip) => chip.parentElement.compareDocumentPosition(document.querySelector('#chips > li:not([hidden])')) & Node.DOCUMENT_POSITION_FOLLOWING);
    await frame.locator(above ? '#more-up' : '#more-down').click();
  }
  await step.click();
}
export const onward = (frame) => beside(frame, 1);
export const back = (frame) => beside(frame, -1);
// "Test me first", then on past the algorithm practice it opens on, for tests that start at the questions.
export async function toQuestions(frame) {
  await now(frame).getByRole('button', { name: 'Test me first' }).click();
  while ((await now(frame).locator('.algo').count()) > 0) await onward(frame);
}

// ---- Claude's look, and a walk through every kind of step ------------------------------------------------------------
// Claude's colour tokens, light then dark (claude.com/docs/connectors/building/mcp-apps/design-guidelines, "Color
// tokens"). Claude sends each as light-dark(); a host may send the plain value for its mode instead.
const alpha = (hex, a) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')}, ${a})`;
export const TOKENS = {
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
export const claude = (theme, { plain = false } = {}) => ({
  theme,
  styles: {
    variables: {
      ...Object.fromEntries(Object.entries(TOKENS).map(([name, [light, dark]]) => [name, plain ? (theme === 'dark' ? dark : light) : `light-dark(${light}, ${dark})`])),
      '--font-sans': '"Anthropic Sans", Inter, sans-serif',
    },
  },
});
// Whether the page is drawn in the colours the host gave: they are on the page's root, and only there.
export const hostColours = (frame) => frame.evaluate(() => [...document.documentElement.style].some((name) => name.startsWith('--color-')));
// The chat behind the frame: the dark one as measured in Claude, the light one Claude's
// tertiary background. The page is not told the chat's colour, so what it puts straight on the chat has to read on any
// of Claude's backgrounds for that mode (CHATS).
export const CHAT = { dark: '#181818', light: '#FAF9F5' };
export const CHATS = { dark: ['#141413', CHAT.dark, '#262624', '#30302E'], light: ['#FFFFFF', CHAT.light, '#F5F4ED'] };
export const paintChat = (tab, theme) =>
  tab.evaluate(([scheme, colour]) => {
    document.documentElement.style.colorScheme = scheme;
    document.body.style.background = colour;
  }, [theme, CHAT[theme]]);

// A stand-in for a Commons photo: a drawing of a photo's size, so the page lays it out as it would the real one.
export const picture = (w, h) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs><linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7FA9C9"/><stop offset="1" stop-color="#3F6F93"/></linearGradient></defs>
<rect width="${w}" height="${h}" fill="url(#water)"/>
${Array.from({ length: 9 }, (_, k) => `<path d="M0 ${(h * (k + 0.5)) / 9} q ${w / 8} ${-h / 40} ${w / 4} 0 t ${w / 4} 0 t ${w / 4} 0 t ${w / 4} 0" fill="none" stroke="#DCEBF5" stroke-opacity=".35" stroke-width="${h / 90}"/>`).join('')}
<g transform="translate(${w * 0.62} ${h * 0.42}) scale(${Math.min(w, h) / 540})"><ellipse rx="150" ry="70" fill="#8A6A45"/><circle cx="130" cy="-80" r="46" fill="#6E5536"/><path d="M168 -86 l70 12 -70 16z" fill="#D9A441"/><path d="M-60 -10 q60 -50 150 -10" fill="none" stroke="#3D6FB3" stroke-width="16"/></g>
${[[0.2, 0.62], [0.36, 0.72], [0.5, 0.82]].map(([x, y]) => `<g transform="translate(${w * x} ${h * y}) scale(${Math.min(w, h) / 1300})"><ellipse rx="150" ry="80" fill="#C9A64B"/><circle cx="120" cy="-80" r="56" fill="#B38F3A"/><path d="M168 -86 l60 12 -60 16z" fill="#7A5A22"/></g>`).join('')}
</svg>`);
export const PHOTOS = { landscape: [960, 533], '4:3': [800, 600], portrait: [600, 800] };
export const mediaFor = (shape) => {
  const [width, height] = PHOTOS[shape];
  return { lesson: { file: 'Mallard with ducklings.jpg', src: `https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/Mallard_with_ducklings.jpg/${width}px-Mallard_with_ducklings.jpg`, page: 'https://commons.wikimedia.org/wiki/File:Mallard_with_ducklings.jpg', width, height, author: 'Mat Fascione', license: 'CC BY-SA 2.0', alt: 'A mallard on the water with her ducklings', caption: 'A brood following its mother' } };
};
// Shows an example in the frame, with these changes to its lesson, and a photo of this shape on its opening card (none:
// no photo).
export async function show({ tab, frame, bridge }, { example = 'quicksort', photo = null, lesson: changes = {} } = {}) {
  const { args, result } = results[example];
  const lesson = { ...result.structuredContent.lesson, ...changes };
  if (photo) await tab.route(/upload\.wikimedia\.org/, (route) => route.fulfill({ contentType: 'image/svg+xml', body: picture(...PHOTOS[photo]) }));
  await bridge.sendToolInput({ arguments: { ...args, lesson } });
  await bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, lesson, ...(photo ? { media: mediaFor(photo) } : {}) } });
  await opened(frame);
  if (photo) await until(() => frame.evaluate(() => { const img = document.querySelector('#cell-goal .photo img'); return img.complete && img.naturalWidth > 0; }), Boolean, 'the photo to load');
  return lesson;
}

// Python for the page from the local copy of its package, which npm fetches the first time, in place of the CDN.
export async function servePython(tab) {
  const version = PYTHON.base.match(/pyodide@([^/]+)\//)[1];
  const dir = fileURLToPath(new URL(`../node_modules/.cache/pyodide-${version}`, import.meta.url));
  if (!existsSync(join(dir, 'package', 'pyodide.mjs'))) {
    mkdirSync(dir, { recursive: true });
    execFileSync('npm', ['pack', `pyodide@${version}`, '--silent'], { cwd: dir, shell: process.platform === 'win32' });
    execFileSync('tar', ['-xzf', readdirSync(dir).find((f) => f.endsWith('.tgz'))], { cwd: dir });
  }
  const types = { mjs: 'text/javascript', js: 'text/javascript', wasm: 'application/wasm', json: 'application/json', zip: 'application/zip' };
  await tab.context().route(/cdn\.jsdelivr\.net\/npm\/pyodide@[^/]+\//, async (route) => {
    const file = new URL(route.request().url()).pathname.split('/').pop();
    const headers = { 'access-control-allow-origin': '*' };
    try {
      await route.fulfill({ body: await readFile(join(dir, 'package', file)), contentType: types[file.split('.').pop()] ?? 'application/octet-stream', headers });
    } catch {
      await route.fulfill({ status: 404, headers });
    }
  });
}

// The page as shown: the bottom of its last visible part, plus the column's padding below it.
export const content = (frame) =>
  frame.evaluate(() => {
    const nb = document.getElementById('nb');
    const bottom = Math.max(...[...nb.children].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect().bottom));
    return Math.ceil(bottom + scrollY + parseFloat(getComputedStyle(nb).paddingBottom));
  });
export const frameHeight = async (tab) => (await tab.locator('#f').boundingBox()).height;
// The parts of the page that scroll up and down in themselves, with something out of sight to scroll to. Only a box to
// type in may.
export const innerScrolls = (frame) =>
  frame.evaluate(() => [...document.querySelectorAll('#nb, #nb *')].filter((e) => e.checkVisibility() && !e.matches('textarea') && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1).map((e) => e.id || e.className || e.localName));
// Waits until the page has asked the host for the height it shows, and the chat has made the frame that tall (or as
// tall as its cap allows).
export const fitted = (tab, frame, seen, cap = Infinity) =>
  until(
    async () => ({ asked: seen.sizes.at(-1), shows: await content(frame), tall: await frameHeight(tab) }),
    ({ asked, shows, tall }) => Math.abs(asked - shows) <= 1 && Math.abs(tall - Math.min(asked, cap)) <= 1,
    'the page to ask for its height, and the frame to take it',
  );

// How every piece of text in these parts of the page stands out from what is behind it, as WCAG counts contrast. What
// is behind it: the chat's colour, then each background from the page down to the text, with every opacity on the way.
// chats: the colours the chat may have behind a page that paints none; the lowest contrast over them is the one given.
// Left out: text that is not shown, controls that are switched off, and what the page has made wait (inert: the card
// under a list of steps opened over it, dimmed until the list closes). Returns the texts under 4.5:1 (3:1 for large
// text: 24px, or 18.66px bold), and how many texts it measured.
export const lowContrast = (frame, parts, chats) =>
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
      // element with an opacity fades with all it holds. made: the style of its ::before or ::after, if the text is there.
      const drawn = (e, ink, made) => {
        let bg = read(getComputedStyle(e).backgroundColor);
        if (made) bg = over(read(made.backgroundColor), bg);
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
      const measure = (e, words, style, ink, made) => {
        const size = parseFloat(style.fontSize);
        const least = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700) ? 3 : 4.5;
        const worst = Math.min(...drawn(e, read(ink), made).map(([text, bg]) => ratio(text, bg)));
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
            if (/[^\s"']/.test(made.content.replace(/^(none|normal)$/, '').replace(/counter\([^)]*\)/g, '1'))) measure(e, `${pseudo} ${made.content}`, made, made.color, made);
          }
        }
      }
      return { low, texts };
    },
    [parts, chats],
  );

// On to a step by the keys, once a press in the lesson has given it the keyboard: Alt+→ goes to the step after this
// one, whatever it asks (from outside a field, where the keys move the caret).
export async function goTo(frame, id) {
  for (let k = 0; k < 30 && (await at(frame)) !== `step-${id}`; k++) {
    await frame.evaluate(() => document.activeElement?.blur());
    await frame.locator('body').press('Alt+ArrowRight');
  }
  assert.equal(await at(frame), `step-${id}`);
}
// Opens the card on a step's first line with a note: by its number, or on touch by its button under the code.
export const openLine = (card) => card.locator('button.ln.noted:visible, .line-notes:visible button').first().click();
export const blockOf = (example, type) => results[example].result.structuredContent.lesson.blocks.find((b) => b.type === type);
// quicksort's five steps, over and over, each time with names of their own: a lesson of n steps, for show. (teach takes 12
// at most; the page takes what it gets.)
export const quicksortOf = (n) => ({
  blocks: Array.from({ length: n }, (_, k) => {
    const block = results.quicksort.result.structuredContent.lesson.blocks[k % 5];
    const round = Math.floor(k / 5) + 1;
    return round === 1 ? block : { ...block, id: `${block.id}-${round}`, title: `${block.title}, part ${round}` };
  }),
});

// A one-second clip recorded in the browser, as Film my try records one (its webm has no length in its header), as bytes.
const recordClip = async (tab) =>
  Buffer.from(
    await tab.evaluate(async () => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 160, height: 120 });
      const g = canvas.getContext('2d');
      const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: 'video/webm' });
      const chunks = [];
      recorder.ondataavailable = (e) => chunks.push(e.data);
      const stopped = new Promise((resolve) => (recorder.onstop = resolve));
      recorder.start();
      const t0 = performance.now();
      await new Promise((resolve) => {
        const frame = () => {
          const k = (performance.now() - t0) / 1000;
          g.fillStyle = '#fff';
          g.fillRect(0, 0, 160, 120);
          g.fillStyle = '#d9733c';
          g.fillRect(20 + 100 * Math.min(1, k), 40, 20, 40);
          if (k < 1) requestAnimationFrame(frame);
          else resolve();
        };
        frame();
      });
      recorder.stop();
      await stopped;
      const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer());
      let text = '';
      for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(text);
    }),
    'base64',
  );
// Gives the open footage step a clip: the student's, through Load my clip, or the pro's, through its button in the fold.
const CLIPS = { 'Load my clip': [0, 'my-try'], 'Load the pro clip': [1, 'pro'] };
export const loadClip = async ({ tab, frame }, name = 'Load my clip') => {
  const [slot, file] = CLIPS[name];
  const buffer = await recordClip(tab);
  const [chooser] = await Promise.all([tab.waitForEvent('filechooser'), now(frame).getByRole('button', { name }).click()]);
  await chooser.setFiles({ name: `${file}.webm`, mimeType: 'video/webm', buffer });
  await until(() => now(frame).locator('.clip-slot').nth(slot).locator('.count').textContent(), (t) => new RegExp(`^${file}\\.webm is \\d+\\.\\d s long\\.$`).test(t), `the clip from ${name}, with its length`);
};
// A stand-in for the hand tracker, which the page fetches from a CDN: it finds a hand in every frame (made up, a little
// different each time), none ('none'), or fails to start ('down'), as the frame's __tracker says. It counts its starts
// (__starts), and waits to start for __hold, a promise the test keeps.
const TRACKER = `
let n = 0;
const hand = (k) => Array.from({ length: 21 }, (_, i) => ({ x: 0.3 + 0.02 * i + 0.03 * Math.sin(k / 3 + i), y: 0.3 + 0.015 * i + 0.03 * Math.cos(k / 4 + i * 1.3), z: 0 }));
export const FilesetResolver = { forVisionTasks: async () => ({}) };
export const HandLandmarker = {
  createFromOptions: async () => {
    globalThis.__starts = (globalThis.__starts ?? 0) + 1;
    await globalThis.__hold;
    if (globalThis.__tracker === 'down') throw new Error('The model did not load');
    return { detectForVideo: () => { const found = globalThis.__tracker === 'none' ? [] : [hand(n++)]; return { landmarks: found, worldLandmarks: found }; }, close() {} };
  },
};
export const PoseLandmarker = HandLandmarker;`;
export const trackHands = (tab) => tab.route(/tasks-vision.*vision_bundle/, (r) => r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: TRACKER }));

// Every kind of step, as a student reaches it in each example. look(name) is called at each: on the opening card, a note
// with the Next line under it, a run under way, the question it asks before a round (one with a bar set aside), its end
// (where its buttons go off), the options with How sure, each band, a table, practice, the recap, Contents in the card's
// place (from 600px the names of the steps, over it) and Settings there, a review card, a diagram, code with a line's note, the same code
// in another language, a cycle, flashcards front and back, the how-to steps beside their 3D model with a mistake, a why
// and Try it, the footage step, the 3D model's own card, a lucky guess with its reason, a put-in-order and a label question.
const WALKS = {
  quicksort: async ({ frame, card, look }) => {
    await look('the opening card');
    await press(frame);
    await look('a note, with the Next line');
    await goTo(frame, 'run');
    const move = card.getByRole('button', { name: 'Next move' });
    for (let k = 0; k < 6; k++) await move.click();
    await look('the algorithm run');
    await card.getByText('More controls', { exact: true }).click();
    await card.getByLabel('Predict where each pivot lands').check();
    while (await card.locator('.algo:has(.bar.out) .algo-ask').isHidden()) await move.click();
    await look('a question in the run');
    while (await card.locator('.algo-practice').isHidden()) await move.click();
    await look('the end of the run');
    await goTo(frame, 'check');
    const q = blockOf('quicksort', 'quiz').questions[0];
    const wrong = q.answer === 0 ? 1 : 0;
    await look('a question');
    await card.locator('.opt').nth(wrong).click();
    await look('answer options and How sure');
    await checkAs(frame, 'Sure');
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
    for (const [scene, opener] of [['Contents', '#segs:visible, #map-btn:visible'], ['Settings', '#settings-btn']]) {
      await frame.locator(opener).click();
      await look(scene);
      await frame.locator(opener).click();
    }
    await press(frame); // Review the 2
    await look('a review card');
  },
  'python-basics': async ({ frame, card, look }) => {
    await press(frame);
    await goTo(frame, 'indexes');
    await look('a diagram');
    await goTo(frame, 'predict-list');
    await openLine(card);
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
    for (const [aside, has, starts] of [['a common mistake', 'mistake', /^Common mistake\. /], ['a why', 'why', /^Why\? /]]) {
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
    await checkAs(frame, 'Not sure');
    await look('a lucky guess, to explain');
    await card.locator('.explain').fill('The fingertips sit where the handles close.');
    await press(frame); // Explain
    await look('a reason given');
    await press(frame); // Next question
    await look('a put-in-order question');
    await card.locator('.order-list .moves > :enabled').first().click(); // not the right order yet
    await press(frame); // Check
    await look('a put-in-order question, checked');
    // The first order comes from the words, so in another language more may be out of place, and a hint comes first.
    const hint = card.getByRole('button', { name: 'Need a hint?' });
    if (await hint.count()) await hint.click();
    await card.getByRole('button', { name: 'Show answer' }).click();
    await press(frame); // Next question
    await look('a label question');
    for (const pick of await card.locator('.label-picks select').all()) await pick.selectOption({ index: 1 });
    await press(frame); // Check
    await look('a label question, checked');
  },
};
// Walks the examples in a chat of this theme, whose host gives this context, in a frame this wide (717px);
// under 600px it is a phone's, touched. full: in full screen, 900px tall. choose: what the student picks in the settings
// before the walk, by its words there ('Light', 'Bold'). see(name, host) is called at each scene, once the page has the
// height it asked for.
export async function everyStep({ theme, context = claude(theme), choose = [], examples = Object.keys(WALKS), width = 717, full = false }, see) {
  const phone = width < 600;
  for (const example of examples) {
    const host = await openHost(
      { updateModelContext: { text: {} }, message: { text: {} } },
      { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'], ...context, ...(phone ? { platform: 'mobile', deviceCapabilities: { touch: true, hover: false } } : {}) },
      { width, touch: phone },
    );
    const { tab, frame, seen } = host;
    tab.setDefaultTimeout(10000);
    try {
      await paintChat(tab, theme);
      // Python is left loading: the code is looked at, not run.
      await tab.route(/cdn\.jsdelivr\.net/, () => {});
      await show(host, { example, photo: example === 'quicksort' ? 'landscape' : null });
      if (full) {
        await tab.setViewportSize({ width, height: 900 });
        await frame.locator('#full-btn').click();
        await until(() => frame.evaluate(() => document.documentElement.dataset.display), (d) => d === 'fullscreen', 'full screen');
      }
      if (choose.length) {
        await press(frame);
        await frame.locator('#settings-btn').click();
        for (const words of choose) await frame.locator('#settings').getByRole('radio', { name: words, exact: true }).check();
        await frame.locator('#settings-btn').click();
        // Back to the goal from the card: Alt+arrows are the page's keys, not the Settings button's.
        await now(frame).locator('h2').press('Alt+ArrowLeft');
        assert.equal(await at(frame), 'step-goal');
      }
      const look = async (name) => {
        const sized = full ? await steady(frame) : await fitted(tab, frame, seen);
        await see(name, { ...host, sized });
      };
      await WALKS[example]({ ...host, card: now(frame), look });
      assert.deepEqual(seen.errors, [], `${example}, ${theme}`);
    } finally {
      await tab.close();
    }
  }
}
