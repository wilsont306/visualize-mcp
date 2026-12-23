// The stand-in host the page tests share (npm run test:host runs every page-tests/host*.js file).
//
// Shows the lesson inside a stand-in MCP Apps host, as a chat app would: the real server (over stdio) gives the UI
// resource and the teach result, the resource runs in a sandboxed iframe (scripts only, no same origin), and the
// ext-apps AppBridge here in Node is the host on the other end of postMessage. Needs Playwright and its Chromium,
// which are not dependencies of the package: it looks for them locally, then in the global npm folder.
import { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';
import { AppBridge } from '@modelcontextprotocol/ext-apps/app-bridge';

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
// SHOTS=docs/screenshots npm run test:host also saves screenshots of what some tests see there, at twice the pixels.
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

// Starts the server and the browser for one test file, and teaches the example lessons once. When no test in the file
// matches --test-name-pattern, node:test runs the after hook without waiting for the before hook: so after waits for
// what before started, then closes it.
export function useHost() {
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
    for (const name of ['quicksort', 'balisong-y2k']) {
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

// Opens the host with these capabilities and connects the bridge. Returns the tab, the frame and the bridge, plus
// what the page told the host, and setContext(changes), which changes the host context as a chat would. width: the
// frame's width; height: the one height a chat keeps the frame at, saying nothing of it, whatever the page asks for;
// touch: a touch screen, as on a phone; page: the page in the frame, if not the lesson page.
export async function openHost(capabilities, hostContext = { displayMode: 'inline', availableDisplayModes: ['inline'] }, { width = 760, height = null, touch = false, page = resource } = {}) {
  const tab = await browser.newPage({ viewport: { width: 800, height: 1000 }, deviceScaleFactor: SHOTS ? 2 : 1, reducedMotion: 'reduce', hasTouch: touch });
  const seen = { errors: [], requests: [], context: [], messages: [], links: [], violations: [], sizes: [] };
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
  // context names (containerDimensions.maxHeight), with the rest clipped; in fullscreen, the whole tab.
  let context = hostContext;
  const fit = () => {
    const asked = seen.sizes.at(-1);
    const px = context.displayMode === 'fullscreen' ? tab.viewportSize().height : (height ?? Math.min(asked ?? Infinity, context.containerDimensions?.maxHeight ?? Infinity));
    if (px === Infinity) return;
    // A size can arrive as the test closes the tab.
    tab.evaluate((h) => (document.getElementById('f').style.height = `${h}px`), px).catch(() => {});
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
  const initialized = new Promise((resolve) => (bridge.oninitialized = resolve));
  await bridge.connect(transport);
  await tab.goto(HOST);
  const quiet = new Promise((_, reject) => setTimeout(() => reject(new Error(`the lesson never finished the MCP Apps handshake: ${seen.errors.concat(seen.violations).join(' | ') || 'no error shown'}`)), 15000));
  await Promise.race([initialized, quiet]);
  const frame = tab.frames().find((f) => f.url() === FRAME);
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
export const press = (frame) => primary(frame).click();
export const opened = (frame) => until(() => frame.evaluate(() => ({ hidden: document.getElementById('msg').hidden, msg: document.getElementById('msg').textContent })), (s) => s.hidden, 'the lesson to open');
// The page as it sits in the host, down to the end of what it shows, saved when SHOTS names a folder.
export async function shoot(tab, frame, name) {
  if (!SHOTS) return;
  // Clicks scroll the host to reach a button; the shot starts at the top of the frame.
  await tab.evaluate(() => scrollTo(0, 0));
  await frame.evaluate(() => scrollTo(0, 0));
  const box = await tab.locator('#f').boundingBox();
  const bottom = await frame.evaluate(() => Math.max(...[...document.querySelectorAll('#nb > *')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect().bottom)));
  await tab.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true, clip: { ...box, height: Math.min(box.height, Math.ceil(bottom) + 24) } });
}
export const at = (frame) => now(frame).getAttribute('id');
// In the page: waits until it has stopped moving. What the page does in answer to a change (a resize, a new style, a
// part that grows) is done by the end of the next frame it draws, where its resize handlers and observers run. So this
// waits for a frame to be drawn, and goes on while each one moves something: the frame's size, the scroll, the page's
// height, the outline's mode, or the place of the column, the outline, its lists (and how far they are scrolled) or the
// open card.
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
export const steady = (frame) => frame.evaluate(stopped);
// Makes the frame this wide, as a chat column, a side panel or a phone would, and waits until the page has laid itself
// out for it: the frame is that wide inside, and the page has stopped moving.
export async function setWidth(tab, frame, px) {
  await tab.evaluate((w) => (document.getElementById('f').style.width = `${w}px`), px);
  await until(() => frame.evaluate(() => innerWidth), (w) => w === px, `the frame to be ${px}px wide`);
  await steady(frame);
}
// To the step after the open one (by 1) or the one before it (by -1), whatever path Continue takes, recording nothing.
// A phone's bar has arrows for it. At 600px and wider the steps are down the side instead: the number beside the one
// you are on in the strip, or its row when the outline is open.
async function beside(frame, by) {
  const arrow = frame.locator(by > 0 ? '#onward' : '#prev');
  if (await arrow.isVisible()) return arrow.click();
  const steps = frame.locator((await frame.locator('#chips').isVisible()) ? '#chips .chip' : '#map-list .map-row');
  const k = await steps.evaluateAll((all) => all.findIndex((s) => s.getAttribute('aria-current') === 'step'));
  await steps.nth(k + by).click();
}
export const onward = (frame) => beside(frame, 1);
export const back = (frame) => beside(frame, -1);
// "I can already: test me", then on past the algorithm practice it opens on, for tests that start at the questions.
export async function toQuestions(frame) {
  await now(frame).getByRole('button', { name: 'I can already: test me' }).click();
  while ((await now(frame).locator('.algo').count()) > 0) await onward(frame);
}
