// My driver: the page the real server served (page-teach.html, page-practice.html from prep.mjs) in a stand-in host, as
// page-tests/harness.js makes it, but with every part of the host's behaviour open to a script.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
export const W = '/tmp/claude-0/s/187930985799/scratchpad/wt/look-page';
export const HERE = '/tmp/claude-0/s/187930985799/scratchpad/whole/page';
const need = createRequire(join(W, 'package.json'));
const { AppBridge } = need('@modelcontextprotocol/ext-apps/app-bridge');
const { chromium } = createRequire('/opt/node22/lib/node_modules/noop.js')('playwright');
export const H = await import(join(W, 'page-tests/harness.js'));
export const PAGE = { teach: readFileSync(join(HERE, 'page-teach.html'), 'utf8'), practice: readFileSync(join(HERE, 'page-practice.html'), 'utf8') };
export const CSP = { teach: JSON.parse(readFileSync(join(HERE, 'csp-teach.json'), 'utf8')).csp, practice: JSON.parse(readFileSync(join(HERE, 'csp-practice.json'), 'utf8')).csp ?? {} };
export const TAUGHT = JSON.parse(readFileSync(join(HERE, 'taught.json'), 'utf8'));
export const PIC = (name) => JSON.parse(readFileSync(join(W, `docs/examples/scenes/${name}.json`), 'utf8'));
export const HOST = 'https://host.test/';
export const FRAME = 'https://sandbox.test/lesson.html';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const launch = (args = []) => chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', ...args], ignoreDefaultArgs: ['--hide-scrollbars'] });

function cspHeader(csp) {
  const extra = (list) => (list ?? []).join(' ');
  return ["default-src 'none'", `script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob: ${extra(csp.resourceDomains)}`, "style-src 'unsafe-inline'", `font-src data: ${extra(csp.resourceDomains)}`, `img-src data: blob: ${extra(csp.resourceDomains)}`, `media-src blob: data: ${extra(csp.resourceDomains)}`, `connect-src ${extra(csp.connectDomains)}`, 'worker-src blob:'].join('; ');
}
const hostPage = (width, sandbox, allow) => `<!doctype html><html><body style="margin:0">
<iframe id="f" src="${FRAME}" sandbox="${sandbox}" allow="${allow}" style="display:block;width:${width}px;height:900px;border:0"></iframe>
<script>
const f = document.getElementById('f');
window.addEventListener('message', (e) => { if (e.source === f.contentWindow) __toNode(JSON.stringify(e.data)); });
window.__send = (m) => f.contentWindow.postMessage(m, '*');
</script></body></html>`;

// Opens a host. mode: inline or fullscreen; cap: the tallest the chat lets the frame be; view: the window [w, h] in full
// screen, or the screen inline; on: { message, context, mode, link } the host's answers, each a function (p, seen).
export async function open(browser, { width = 717, view = null, cap = null, mode = 'inline', modes = ['inline', 'fullscreen'], touch = false, theme = 'light', motion = 'no-preference', dots = 1, sandbox = 'allow-scripts', allow = '', capabilities = { updateModelContext: { text: {} }, message: { text: {} }, openLinks: {} }, context = {}, on = {}, page = 'teach', init = null, colours = true, ctx = null, before = null } = {}) {
  const full = mode === 'fullscreen';
  const viewport = view ? { width: view[0], height: view[1] } : { width: Math.max(800, width), height: 1000 };
  if (full) width = viewport.width;
  const context_ = ctx ?? (await browser.newContext({ viewport, deviceScaleFactor: dots, reducedMotion: motion, hasTouch: touch }));
  const tab = await context_.newPage();
  if (ctx) await tab.setViewportSize(viewport);
  tab.setDefaultTimeout(10000);
  const seen = { errors: [], console: [], requests: [], context: [], messages: [], links: [], sizes: [], modes: [], failed: [] };
  tab.on('pageerror', (e) => seen.errors.push(String(e.stack ?? e).slice(0, 600)));
  tab.on('console', (m) => { if (m.type() === 'error') seen.errors.push(`console: ${m.text().slice(0, 400)}`); else if (m.type() === 'warning') seen.console.push(m.text().slice(0, 300)); });
  tab.on('request', (r) => seen.requests.push(r.url()));
  if (init) await tab.addInitScript(init);
  await tab.route(HOST, (r) => r.fulfill({ contentType: 'text/html', body: hostPage(width, sandbox, allow) }));
  await tab.route(FRAME, (r) => r.fulfill({ contentType: 'text/html', body: PAGE[page], headers: { 'content-security-policy': cspHeader(CSP[page] ?? {}) } }));
  if (before) await before(tab, seen);
  let hostContext = { displayMode: mode, availableDisplayModes: modes, ...(colours ? H.claude(theme) : { theme }), ...(cap ? { containerDimensions: { maxHeight: cap } } : {}), ...(touch ? { platform: 'mobile', deviceCapabilities: { touch: true, hover: false } } : {}), ...context };
  const transport = { async start() {}, async send(m) { await tab.evaluate((msg) => window.__send(msg), m).catch(() => {}); }, async close() {} };
  await tab.exposeBinding('__toNode', (_s, json) => transport.onmessage?.(JSON.parse(json)));
  const bridge = new AppBridge(null, { name: 'host test', version: '0.0.0' }, capabilities, { hostContext });
  const fit = () => {
    if (seen.held) return;
    const px = hostContext.displayMode === 'fullscreen' ? tab.viewportSize().height : Math.min(seen.sizes.at(-1) ?? Infinity, hostContext.containerDimensions?.maxHeight ?? Infinity);
    if (px !== Infinity) tab.evaluate((h) => (document.getElementById('f').style.height = `${h}px`), px).catch(() => {});
  };
  bridge.addEventListener('sizechange', ({ height }) => { if (height !== undefined) { seen.sizes.push(height); fit(); } });
  const setContext = (changes) => { hostContext = { ...hostContext, ...changes }; bridge.setHostContext(hostContext); fit(); };
  bridge.onrequestdisplaymode = async (p) => { seen.modes.push(p.mode); if (on.mode) return on.mode(p, seen, setContext); setContext({ displayMode: p.mode }); return { mode: p.mode }; };
  bridge.onupdatemodelcontext = async (p) => { seen.context.push(p.content.map((c) => c.text).join('')); return on.context ? on.context(p, seen) : {}; };
  bridge.onmessage = async (p) => { seen.messages.push(p.content.map((c) => c.text).join('\n')); return on.message ? on.message(p, seen) : {}; };
  bridge.onopenlink = async (p) => { seen.links.push(p.url); return on.link ? on.link(p, seen) : {}; };
  const initialized = new Promise((r) => (bridge.oninitialized = r));
  await bridge.connect(transport);
  await tab.goto(HOST);
  await Promise.race([initialized, sleep(15000).then(() => { throw new Error('no handshake: ' + seen.errors.join(' | ')); })]);
  const frame = tab.frames().find((f) => f.url() === FRAME);
  await H.paintChat(tab, theme).catch(() => {});
  const setWidth = async (px) => { await tab.evaluate((w) => (document.getElementById('f').style.width = `${w}px`), px); };
  return { tab, frame, bridge, seen, setContext, setWidth, ctx: context_, fit, close: () => (ctx ? tab.close() : context_.close()) };
}
// Shows a lesson by its name in TAUGHT, with these changes to it.
export async function show(host, name = 'quicksort', changes = {}, { result = {}, wait = true } = {}) {
  const t = TAUGHT[name];
  const lesson = { ...t.result.structuredContent.lesson, ...changes };
  await host.bridge.sendToolInput({ arguments: { ...t.args, lesson } });
  await host.bridge.sendToolResult({ ...t.result, structuredContent: { ...t.result.structuredContent, lesson, ...result } });
  if (wait) await H.opened(host.frame);
  return lesson;
}
export const scene = (name, more = {}) => ({ id: name, type: 'scene', title: `Picture ${name}`, picture: PIC(name), sources: [1], ...more });
export const note = (id) => ({ id, type: 'note', title: `Note ${id}`, text: 'A few words between the pictures.', sources: [1] });
export const { now, primary, label, until, steady, goTo, toStep, at } = H;
export const press = async (frame) => primary(frame).click();
// What the open card and the page are like, in short.
export const state = (frame) => frame.evaluate(() => {
  const step = document.querySelector('.step[data-state="now"]');
  const a = document.activeElement;
  const name = (e) => (e ? `${e.localName}${e.id ? `#${e.id}` : ''}${[...e.classList].map((c) => `.${c}`).join('')}` : null);
  return {
    step: step?.id ?? null, nows: document.querySelectorAll('.step[data-state="now"]').length,
    main: step?.querySelector('[data-primary] .go-label')?.textContent.trim() ?? null, off: step?.querySelector('[data-primary]')?.getAttribute('aria-disabled') ?? null, busy: step?.querySelector('[data-primary]')?.getAttribute('aria-busy') ?? null,
    sec: [...(step?.querySelectorAll('.acts .sec button') ?? [])].filter((b) => b.offsetParent).map((b) => b.textContent.trim()),
    band: step?.querySelector('.band')?.innerText.replace(/\s+/g, ' ').slice(0, 200) ?? null,
    focus: name(a), said: document.getElementById('announce').textContent, mode: document.documentElement.dataset.display, settings: !document.getElementById('settings').hidden, map: !document.getElementById('step-map').hidden,
    wide: document.documentElement.scrollWidth - innerWidth,
  };
});
export const shot = (host, file, opts = {}) => host.tab.screenshot({ path: join(HERE, file), ...opts });
export const log = (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))));
