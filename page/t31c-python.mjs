// A slow connection: Python's files don't come within the 90 s the page waits, and do come after that. The student waits on
// the step, having pressed Run to check.
import { launch, open, show, log, press, H, sleep, shot, W } from './lib.mjs';
import { listen, heard } from './lib2.mjs';
import { readFile } from 'node:fs/promises';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
const DIR = join(W, 'node_modules/.cache', readdirSync(join(W, 'node_modules/.cache')).find((d) => d.startsWith('pyodide-')), 'package');
const types = { mjs: 'text/javascript', js: 'text/javascript', wasm: 'application/wasm', json: 'application/json', zip: 'application/zip' };
const start = Date.now(); // what is asked for in the first minute never comes, what is asked for later does
const browser = await launch();
try {
  const host = await open(browser, { width: 717, cap: 700, before: (tab) => tab.context().route(/cdn\.jsdelivr\.net/, async (route) => { if (Date.now() - start < 60000) return; const file = new URL(route.request().url()).pathname.split('/').pop(); const headers = { 'access-control-allow-origin': '*' }; try { await route.fulfill({ body: await readFile(join(DIR, file)), contentType: types[file.split('.').pop()] ?? 'application/octet-stream', headers }); } catch { await route.fulfill({ status: 404, headers }); } }) });
  const { frame, seen } = host; const t0 = Date.now(); const s = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
  await show(host, 'python-basics'); await listen(frame); await press(frame); await H.toStep(frame, 3); await heard(frame);
  const card = H.now(frame);
  await card.locator('textarea.code-guess').fill('4 pear');
  await press(frame);
  const see = () => frame.evaluate(() => { const c = document.querySelector('.step[data-state="now"]'); const g = c.querySelector('[data-primary]'); return { main: g.querySelector('.go-label').textContent, busy: g.getAttribute('aria-busy'), beside: [...c.querySelectorAll('.acts .sec button')].filter((b) => b.checkVisibility()).map((b) => b.textContent.trim()), status: c.querySelector('.status').textContent, didnt: c.querySelector('.py-down').hidden ? null : c.querySelector('.py-down').innerText.replace(/\s+/g, ' ').slice(0, 90), band: c.querySelector('.band').innerText.replace(/\s+/g, ' ').slice(0, 60) }; });
  log(s(), 'pressed Run to check', await see());
  let was = '';
  while (Date.now() - t0 < 200000) {
    const now = await see(); const j = JSON.stringify(now); if (j !== was) { log(s(), now, 'heard', await heard(frame)); was = j; }
    if (now.didnt && now.band) { await sleep(500); await shot(host, 't31c-both.png'); break; }
    if (!now.didnt && now.band) break;
    await sleep(250);
  }
  log(s(), 'end', await see(), 'errors', seen.errors.filter((e) => !/Failed to load/.test(e)));
  // The next code step, and running this one again.
  await H.toStep(frame, 8); await sleep(800); log('the next code step', await see(), await heard(frame));
  await press(frame); await sleep(1500); log('its main button', await see(), 'messages', seen.messages.length, await heard(frame));
} finally { await browser.close(); }
