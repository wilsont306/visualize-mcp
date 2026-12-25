// A stand-in chat: shows a page (any version's) in a sandboxed frame under the CSP it declares and hands it a teach result.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('/opt/node22/lib/node_modules/noop.js');
export const { chromium } = require('playwright');
const { AppBridge } = await import('/tmp/claude-0/s/187930985799/scratchpad/whole/release/inst/node_modules/@modelcontextprotocol/ext-apps/dist/src/app-bridge.js').catch(async () => import(createRequire('/tmp/claude-0/s/187930985799/scratchpad/whole/release/inst/node_modules/x.js').resolve('@modelcontextprotocol/ext-apps/app-bridge')));
const HOST = 'https://host.test/', FRAME = 'https://sandbox.test/lesson.html';
const hostPage = (w, h) => `<!doctype html><html><body style="margin:0;background:#FAF9F5"><iframe id="f" src="${FRAME}" sandbox="allow-scripts" style="display:block;width:${w}px;height:${h}px;border:0"></iframe>
<script>const f=document.getElementById('f');addEventListener('message',(e)=>{if(e.source===f.contentWindow)__toNode(JSON.stringify(e.data))});window.__send=(m)=>f.contentWindow.postMessage(m,'*');</script></body></html>`;
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==', 'base64');
export const launch = () => chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
export async function show(browser, { page, ui, width = 760, height = 760, mode = 'inline', modes = ['inline', 'fullscreen'], theme = 'light', capabilities = { openLinks: {}, message: { text: {} }, updateModelContext: { text: {} } }, context = {}, dots = 1 }) {
  const tab = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce', deviceScaleFactor: dots });
  const seen = { errors: [], requests: [], context: [], messages: [], links: [], sizes: [], modes: [] };
  tab.on('pageerror', (e) => seen.errors.push(`pageerror: ${e.stack ?? e}`));
  tab.on('console', (m) => { if (m.type() === 'error' || /Content Security Policy/.test(m.text())) seen.errors.push(`console: ${m.text()}`); });
  tab.on('request', (r) => { if (!r.url().startsWith('https://host.test') && !r.url().startsWith('https://sandbox.test') && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) seen.requests.push(r.url()); });
  const csp = ui?.csp ?? {}; const x = (l) => (l ?? []).join(' ');
  const header = ["default-src 'none'", `script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob: ${x(csp.resourceDomains)}`, "style-src 'unsafe-inline'", `font-src data: ${x(csp.resourceDomains)}`, `img-src data: blob: ${x(csp.resourceDomains)}`, `media-src blob: data: ${x(csp.resourceDomains)}`, `connect-src ${x(csp.connectDomains)}`, 'worker-src blob:'].join('; ');
  await tab.route('**/*', (r) => /wikimedia/.test(r.request().url()) ? r.fulfill({ contentType: 'image/png', body: PIXEL }) : r.abort());
  await tab.route(HOST, (r) => r.fulfill({ contentType: 'text/html', body: hostPage(width, height) }));
  await tab.route(FRAME, (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: page, headers: { 'content-security-policy': header } }));
  const transport = { async start() {}, async send(m) { await tab.evaluate((msg) => window.__send(msg), m); }, async close() {} };
  await tab.exposeBinding('__toNode', (_s, json) => transport.onmessage?.(JSON.parse(json)));
  const bridge = new AppBridge(null, { name: 'host test', version: '0.0.0' }, capabilities, { hostContext: { theme, displayMode: mode, availableDisplayModes: modes, ...context } });
  bridge.addEventListener?.('sizechange', (s) => seen.sizes.push(s.height));
  bridge.onrequestdisplaymode = async ({ mode: m }) => { seen.modes.push(m); bridge.setHostContext({ theme, displayMode: m, availableDisplayModes: modes, ...context }); return { mode: m }; };
  bridge.onupdatemodelcontext = async (p) => { seen.context.push((p.content ?? []).map((c) => c.text).join('')); return {}; };
  bridge.onmessage = async (p) => { seen.messages.push(p.content.map((c) => c.text).join('\n')); return {}; };
  bridge.onopenlink = async (p) => { seen.links.push(p.url); return {}; };
  const ready = new Promise((r) => (bridge.oninitialized = r));
  await bridge.connect(transport);
  await tab.goto(HOST);
  const ok = await Promise.race([ready.then(() => true), new Promise((r) => setTimeout(() => r(false), 20000))]);
  if (!ok) throw new Error(`no handshake: ${seen.errors.join(' | ')}`);
  const frame = tab.frames().find((f) => f.url() === FRAME);
  return { tab, frame, bridge, seen };
}
export const wait = async (fn, what, ms = 15000) => { const end = Date.now() + ms; let v; while (Date.now() < end) { v = await fn(); if (v) return v; await new Promise((r) => setTimeout(r, 80)); } throw new Error(`timed out: ${what}; last ${JSON.stringify(v)}`); };
export const read = (f) => readFileSync(f, 'utf8');
