// Checks the site in Chromium: no console errors or failed requests, every copy button copies its block, tabs work
// by keyboard, and saves preview screenshots. Run from the repo root: node site/tools/check.mjs
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const site = fileURLToPath(new URL('../', import.meta.url));
const { chromium } = createRequire(import.meta.url)(execSync('npm root -g').toString().trim() + '/playwright');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain', '.png': 'image/png' };
// A local server, so the clipboard API (secure context) is used as on a real host.
const server = http.createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/+/, '') || 'index.html';
  try { const body = await readFile(join(site, path)); res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }); res.end(body); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch();
let failures = 0;
const fail = (m) => { failures++; console.error('FAIL', m); };

for (const [label, viewport, scheme, file] of [
  ['desktop', { width: 1280, height: 800 }, 'light', 'preview-desktop.png'],
  ['mobile', { width: 390, height: 844 }, 'light', 'preview-mobile.png'],
  ['narrow-dark', { width: 360, height: 740 }, 'dark', null],
]) {
  const ctx = await browser.newContext({ viewport, colorScheme: scheme, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('requestfailed', (r) => errors.push('request failed: ' + r.url()));
  page.on('request', (r) => { if (!r.url().startsWith(base)) errors.push('external request: ' + r.url()); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto(base);
  await page.evaluate(() => document.fonts.ready);

  // html clips horizontal overflow, so look for any element (outside scrollers) poking past the right edge, in every tab
  const tabsAll = page.locator('[role="tab"]');
  for (let t = 0; t < await tabsAll.count(); t++) {
    await tabsAll.nth(t).click();
    const wide = await page.evaluate(() => [...document.querySelectorAll('body *')]
      .filter((e) => e.offsetParent && !e.closest('pre') && e.getBoundingClientRect().right > window.innerWidth + 1)
      .map((e) => e.tagName.toLowerCase() + (e.className ? '.' + e.className : '')).slice(0, 5));
    if (wide.length) fail(`${label}: wider than the viewport: ${wide.join(', ')}`);
  }

  // Copy buttons, in every tab
  const tabs = page.locator('[role="tab"]');
  const n = await tabs.count();
  let copied = 0;
  for (let t = 0; t < n; t++) {
    await tabs.nth(t).click();
    const panel = page.locator('[role="tabpanel"]:not([hidden])');
    for (const block of await panel.locator('[data-copy-block]').all()) {
      const want = (await block.locator('pre code').textContent()).trim();
      await block.locator('[data-copy]').click();
      const got = await page.evaluate(() => navigator.clipboard.readText());
      if (got !== want) fail(`${label}: copy gave ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);
      if ((await block.locator('[data-copy]').textContent()) !== 'Copied') fail(`${label}: button did not say Copied`);
      copied++;
    }
  }
  for (const block of await page.locator('.then [data-copy-block]').all()) {
    const want = (await block.locator('pre code').textContent()).trim();
    await block.locator('[data-copy]').click();
    if ((await page.evaluate(() => navigator.clipboard.readText())) !== want) fail(`${label}: prompt copy`);
    copied++;
  }
  // The fallback path (no clipboard API)
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await tabs.nth(2).click();
  const btn = page.locator('[role="tabpanel"]:not([hidden]) [data-copy]').first();
  await btn.click();
  const fb = await btn.textContent();
  if (fb !== 'Copied') fail(`${label}: fallback copy said ${fb}`);

  // Keyboard: arrows, Home, End
  await tabs.nth(0).click();
  await tabs.nth(0).focus();
  await page.keyboard.press('ArrowRight');
  const sel1 = await page.evaluate(() => document.activeElement.id + ':' + document.activeElement.getAttribute('aria-selected'));
  await page.keyboard.press('End');
  const sel2 = await page.evaluate(() => document.activeElement.id);
  await page.keyboard.press('ArrowRight');
  const sel3 = await page.evaluate(() => document.activeElement.id);
  await page.keyboard.press('Home');
  const visible = await page.locator('[role="tabpanel"]:not([hidden])').getAttribute('id');
  if (sel1 !== 'tab-npx:true' || sel2 !== 'tab-hosted' || sel3 !== 'tab-oneclick' || visible !== 'panel-oneclick') fail(`${label}: keyboard tabs ${sel1} ${sel2} ${sel3} ${visible}`);

  if (errors.length) fail(`${label}: ${errors.join('; ')}`);
  console.log(`${label}: ${copied} copy buttons ok, fallback ${fb}, errors ${errors.length}`);

  if (file) {
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: join(site, file), fullPage: true });
  }
  await ctx.close();
}
await browser.close();
server.close();
process.exit(failures ? 1 : 0);
