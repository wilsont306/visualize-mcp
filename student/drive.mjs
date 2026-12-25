// My stand-in host: the lesson page as the server gives it, in a sandboxed frame inside a chat window of a given size,
// with the ext-apps AppBridge as the chat. Every look is a picture of the window, as a student sees it.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const HERE = '/tmp/claude-0/s/187930985799/scratchpad/whole/student';
export const REPO = '/tmp/claude-0/s/187930985799/scratchpad/wt/look-page';
const from = createRequire(join(REPO, 'package.json'));
const lib = (name) => import(pathToFileURL(from.resolve(name)).href);
const { AppBridge } = await lib('@modelcontextprotocol/ext-apps/app-bridge');
const { PYTHON } = await import(pathToFileURL(join(REPO, 'src/page/python.js')).href);
const { chromium } = createRequire(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'noop.js'))('playwright');

const PAGE = readFileSync(join(HERE, process.env.PAGE_HTML ?? 'data/page.html'), 'utf8');
const UI = JSON.parse(readFileSync(join(HERE, process.env.PAGE_CSP ?? 'data/csp.json'), 'utf8'));
export const lessons = (name) => JSON.parse(readFileSync(join(HERE, `data/${name}.json`), 'utf8'));
const HOST = 'https://host.test/';
const FRAME = 'https://sandbox.test/lesson.html';

const alpha = (hex, a) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')}, ${a})`;
const TOKENS = {
  '--color-background-primary': ['#FFFFFF', '#30302E'], '--color-background-secondary': ['#F5F4ED', '#262624'], '--color-background-tertiary': ['#FAF9F5', '#141413'],
  '--color-background-inverse': ['#141413', '#FAF9F5'], '--color-background-info': ['#D6E4F6', '#253E5F'], '--color-background-danger': ['#F7ECEC', '#602A28'],
  '--color-background-success': ['#E9F1DC', '#1B4614'], '--color-background-warning': ['#F6EEDF', '#483A0F'],
  '--color-text-primary': ['#141413', '#FAF9F5'], '--color-text-secondary': ['#3D3D3A', '#C2C0B6'], '--color-text-tertiary': ['#73726C', '#9C9A92'], '--color-text-inverse': ['#FFFFFF', '#141413'],
  '--color-text-info': ['#3266AD', '#80AADD'], '--color-text-danger': ['#7F2C28', '#EE8884'], '--color-text-success': ['#265B19', '#7AB948'], '--color-text-warning': ['#5A4815', '#D1A041'],
  '--color-text-disabled': [alpha('#141413', 0.5), alpha('#FAF9F5', 0.5)], '--color-border-primary': [alpha('#1F1E1D', 0.4), alpha('#DEDCD1', 0.4)],
  '--color-border-secondary': [alpha('#1F1E1D', 0.3), alpha('#DEDCD1', 0.3)], '--color-border-tertiary': [alpha('#1F1E1D', 0.15), alpha('#DEDCD1', 0.15)],
  '--color-ring-primary': [alpha('#141413', 0.7), alpha('#FAF9F5', 0.7)],
};
const claude = (theme) => ({ theme, styles: { variables: { ...Object.fromEntries(Object.entries(TOKENS).map(([n, [l, d]]) => [n, `light-dark(${l}, ${d})`])), '--font-sans': '"Anthropic Sans", Inter, sans-serif' } } });
const CHAT = { dark: '#262624', light: '#FAF9F5' };

const csp = () => {
  const extra = (l) => (l ?? []).join(' ');
  const c = UI.csp;
  return ["default-src 'none'", `script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob: ${extra(c.resourceDomains)}`, "style-src 'unsafe-inline'", `font-src data: ${extra(c.resourceDomains)}`, `img-src data: blob: ${extra(c.resourceDomains)}`, `media-src blob: data: ${extra(c.resourceDomains)}`, `connect-src ${extra(c.connectDomains)}`, 'worker-src blob:'].join('; ');
};
// chat: the frame stands in a column of the window with a little of a chat over and under it, and the window scrolls.
const hostPage = (theme, frameWidth, full) => `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0;background:${CHAT[theme]};color-scheme:${theme}">
${full ? '' : `<div style="font:16px/24px Inter,sans-serif;color:${theme === 'dark' ? '#FAF9F5' : '#141413'};width:${frameWidth}px;max-width:100%;margin:0 auto;padding:${frameWidth < 600 ? '12px 16px' : '20px 0'};box-sizing:border-box">Here is your lesson.</div>`}
<iframe id="f" src="${FRAME}" sandbox="allow-scripts" style="display:block;margin:0 auto;width:${full ? '100%' : `${frameWidth}px`};max-width:100%;height:${full ? '100vh' : '600px'};border:0"></iframe>
${full ? '' : '<div style="height:160px"></div>'}
<script>
const f = document.getElementById('f');
window.addEventListener('message', (e) => { if (e.source === f.contentWindow) __toNode(JSON.stringify(e.data)); });
window.__send = (m) => f.contentWindow.postMessage(m, '*');
</script></body></html>`;

export async function servePython(ctx) {
  const version = PYTHON.base.match(/pyodide@([^/]+)\//)[1];
  const dir = `/home/user/visualize-mcp/node_modules/.cache/pyodide-${version}`;
  if (!existsSync(join(dir, 'package', 'pyodide.mjs'))) throw new Error('no pyodide');
  const types = { mjs: 'text/javascript', js: 'text/javascript', wasm: 'application/wasm', json: 'application/json', zip: 'application/zip' };
  await ctx.route(/cdn\.jsdelivr\.net\/npm\/pyodide@[^/]+\//, async (route) => {
    const file = new URL(route.request().url()).pathname.split('/').pop();
    try {
      await route.fulfill({ body: await readFile(join(dir, 'package', file)), contentType: types[file.split('.').pop()] ?? 'application/octet-stream', headers: { 'access-control-allow-origin': '*' } });
    } catch { await route.fulfill({ status: 404 }); }
  });
}

let browser;
export async function start() {
  // Scrollbars show and take room, as on Windows.
  browser ??= await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'], ignoreDefaultArgs: ['--hide-scrollbars'] });
  return browser;
}
export async function stop() { await browser?.close(); browser = null; }

/** Opens a lesson. mode: 'full' (the lesson fills the window), 'chat' (in the chat's column), 'own' (the page on the disk). */
export async function open({ name, lesson = null, file = null, theme = 'light', width = 1280, height = 800, mode = 'full', frameWidth = null, cap = null, dots = 1, still = false, out, insets = null }) {
  await start();
  const touch = width < 600;
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dots, reducedMotion: still ? 'reduce' : 'no-preference', colorScheme: theme, hasTouch: touch, isMobile: touch && mode === 'own' });
  const tab = await ctx.newPage();
  tab.setDefaultTimeout(15000);
  const seen = { errors: [], messages: [], context: [], links: [], sizes: [], modes: [], failed: [] };
  tab.on('pageerror', (e) => seen.errors.push(String(e)));
  tab.on('console', (m) => { if (m.type() === 'error') seen.errors.push(m.text()); });
  tab.on('requestfailed', (r) => seen.failed.push(r.url().slice(0, 120)));
  await ctx.route(/wikimedia\.org/, (route) => route.fulfill({ contentType: 'image/jpeg', body: readFileSync(join(HERE, 'data/umbrella.jpg')) }));
  await servePython(ctx);
  let frame; let bridge = null; let setContext = () => {};
  if (mode === 'own') {
    await tab.goto(pathToFileURL(file ?? join(HERE, `data/${name}.html`)).href);
    frame = tab.mainFrame();
  } else {
    const full = mode === 'full';
    const fw = frameWidth ?? (touch ? width : Math.min(width - 43, 717));
    const context = { displayMode: full ? 'fullscreen' : 'inline', availableDisplayModes: ['inline', 'fullscreen'], ...claude(theme), ...(touch ? { platform: 'mobile', deviceCapabilities: { touch: true, hover: false } } : {}), ...(cap ? { containerDimensions: { maxHeight: cap } } : {}), ...(insets ? { safeAreaInsets: insets } : {}) };
    await tab.route(HOST, (r) => r.fulfill({ contentType: 'text/html', body: hostPage(theme, fw, full) }));
    await tab.route(FRAME, (r) => r.fulfill({ contentType: 'text/html', body: PAGE, headers: { 'content-security-policy': csp() } }));
    const transport = { async start() {}, async send(m) { await tab.evaluate((x) => window.__send(x), m); }, async close() {} };
    await tab.exposeBinding('__toNode', (_s, json) => transport.onmessage?.(JSON.parse(json)));
    bridge = new AppBridge(null, { name: 'student host', version: '0.0.0' }, { updateModelContext: { text: {} }, message: { text: {} }, openLinks: {} }, { hostContext: context });
    let now = context;
    const fit = () => {
      if (now.displayMode === 'fullscreen') return tab.evaluate(() => { const f = document.getElementById('f'); f.style.height = '100vh'; f.style.width = '100%'; f.style.position = 'fixed'; f.style.inset = '0'; }).catch(() => {});
      const px = Math.min(seen.sizes.at(-1) ?? 600, cap ?? Infinity);
      return tab.evaluate(([h, w]) => { const f = document.getElementById('f'); f.style.position = ''; f.style.width = `${w}px`; f.style.height = `${h}px`; }, [px, fw]).catch(() => {});
    };
    bridge.addEventListener('sizechange', ({ height: h }) => { if (h !== undefined) { seen.sizes.push(h); if (now.displayMode === 'inline') fit(); } });
    setContext = (c) => { now = { ...now, ...c }; bridge.setHostContext(now); fit(); };
    bridge.onrequestdisplaymode = async ({ mode: m }) => { seen.modes.push(m); setContext({ displayMode: m }); return { mode: m }; };
    bridge.onupdatemodelcontext = async (p) => { seen.context.push(p.content.map((c) => c.text).join('')); return {}; };
    bridge.onmessage = async (p) => { seen.messages.push(p.content.map((c) => c.text).join('\n')); return {}; };
    bridge.onopenlink = async (p) => { seen.links.push(p.url); return {}; };
    const ready = new Promise((r) => (bridge.oninitialized = r));
    await bridge.connect(transport);
    await tab.goto(HOST);
    await Promise.race([ready, new Promise((_, no) => setTimeout(() => no(new Error(`no handshake: ${seen.errors.join(' | ')}`)), 20000))]);
    frame = tab.frames().find((f) => f.url() === FRAME);
    const { args, result } = typeof lesson === 'object' && lesson?.args ? lesson : lessons(name);
    const mine = lesson?.lesson ?? result.structuredContent.lesson;
    await bridge.sendToolInput({ arguments: { ...args, lesson: mine } });
    await bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, lesson: mine } });
  }
  await frame.waitForFunction(() => document.getElementById('msg').hidden || !document.getElementById('msg').offsetParent, null, { timeout: 20000 });
  const S = new Session({ tab, ctx, frame, bridge, seen, setContext, out, theme, width, height, mode });
  await S.rest();
  return S;
}

/** What a student sees on the open card, as text. */
function reading() {
  const shown = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const walk = (node) => {
    if (node.nodeType === 3) return node.data;
    if (node.nodeType !== 1 || !shown(node) || node.matches('.sr-only, script, style')) return '';
    if (node.matches('input[type="radio"], input[type="checkbox"]')) return node.checked ? '(x)' : '( )';
    if (node.matches('input, textarea')) return `[${node.value || node.placeholder || ''}]`;
    if (node.matches('select')) return `[${node.selectedOptions[0]?.textContent ?? ''} v]`;
    const inside = [...node.childNodes].map(walk).join('');
    const mark = node.matches('.disc') ? `<${['right', 'wrong', 'unsure', 'done', 'info'].find((k) => node.classList.contains(k)) ?? 'disc'}>` : '';
    const t = mark + inside;
    if (node.matches('button')) return ` {${t.replace(/\s+/g, ' ').trim()}${node.matches('[aria-disabled="true"], :disabled') ? ' OFF' : ''}} `;
    return getComputedStyle(node).display.startsWith('inline') ? t : `\n${t}\n`;
  };
  const card = document.querySelector('#step-map:not([hidden]), #settings:not([hidden])') ?? document.querySelector('.step[data-state="now"]') ?? document.getElementById('cards');
  return walk(card).replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n').trim();
}

export class Session {
  constructor(o) { Object.assign(this, o); this.n = 0; this.log = []; mkdirSync(join(HERE, 'shots', this.out), { recursive: true }); }
  get card() { return this.frame.locator('.step[data-state="now"]'); }
  get main() { return this.card.locator('[data-primary]'); }
  /** Until nothing moves: two pictures of the layout alike, fades over. */
  async rest(ms = 6000) {
    await this.frame.evaluate(async (ms) => {
      const where = (e) => { const r = e?.getBoundingClientRect(); return r ? [r.left, r.top, r.width, r.height] : null; };
      const lay = () => JSON.stringify([innerWidth, innerHeight, scrollX, scrollY, document.documentElement.scrollHeight, where(document.getElementById('cards')), where(document.querySelector('.step[data-state="now"]')), document.querySelector('.step[data-state="now"] .scene')?.dataset.sharp ?? '', document.querySelector('.step[data-state="now"] .scene')?.dataset.moving ?? '', document.querySelector('.step[data-state="now"] .scene')?.dataset.near ?? '']);
      const end = performance.now() + ms;
      let last = lay(), same = 0;
      while (performance.now() < end && same < 5) {
        await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));
        const l = lay();
        same = l === last && !document.getAnimations().some((a) => a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity) ? same + 1 : 0;
        last = l;
      }
    }, ms);
  }
  /** A picture of the window, with what it reads. */
  async snap(label, { rest = true, full = false } = {}) {
    if (rest) await this.rest();
    const id = String(++this.n).padStart(2, '0');
    const path = join(HERE, 'shots', this.out, `${id}.png`);
    await this.tab.screenshot({ path, fullPage: full });
    // In the chat, the whole card too where it is longer than the window.
    if (this.mode === 'chat' && await this.tab.evaluate(() => document.documentElement.scrollHeight > innerHeight + 170)) await this.tab.screenshot({ path: path.replace('.png', '-all.png'), fullPage: true });
    const text = await this.frame.evaluate(reading).catch((e) => `(${e})`);
    const head = await this.frame.evaluate(() => ({ y: scrollY, h: document.documentElement.scrollHeight, inner: innerHeight, msg: document.getElementById('announce').textContent }));
    this.log.push({ id, label, text, head });
    writeFileSync(join(HERE, 'shots', this.out, 'log.json'), JSON.stringify({ log: this.log, seen: { ...this.seen, context: this.seen.context.slice(-3) } }, null, 1));
    return text;
  }
  async go() { await this.main.click(); await this.rest(); }
  async pick(k) { await this.card.locator('.opt:visible').nth(k).click(); }
  async pickText(t) { await this.card.locator('.opt:visible').filter({ hasText: t }).first().click(); }
  async sure(word) { await this.card.locator('.sure').getByText(word, { exact: true }).click(); }
  async btn(name, exact = false) { await this.card.getByRole('button', { name, exact }).first().click(); await this.rest(); }
  async label() { return (await this.main.textContent()).trim().replace(/\s+/g, ' '); }
  async at() { return this.card.getAttribute('id'); }
  async close() {
    writeFileSync(join(HERE, 'shots', this.out, 'log.json'), JSON.stringify({ log: this.log, seen: this.seen }, null, 1));
    if (this.seen.errors.length) console.log(`${this.out}: errors ${JSON.stringify(this.seen.errors.slice(0, 5))}`);
    await this.ctx.close();
  }
}
