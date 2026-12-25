// The same as t31b on today's page (0.5.0): Python's address never answers, Run to check is pressed; does the way out work at once?
import { launch, open, log, H, sleep, PAGE, CSP, HERE } from './lib.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
PAGE.old = readFileSync(join(HERE, 'old-page-teach.html'), 'utf8'); CSP.old = CSP.teach;
const OLD = JSON.parse(readFileSync(join(HERE, 'taught-old.json'), 'utf8'));
const browser = await launch();
try {
  const host = await open(browser, { width: 717, cap: 700, page: 'old', sandbox: 'allow-scripts allow-same-origin', before: (tab) => tab.route(/cdn\.jsdelivr\.net/, () => {}) });
  const { frame, seen } = host; const t0 = Date.now(); const s = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
  const t = OLD['python-basics']; await host.bridge.sendToolInput({ arguments: t.args }); await host.bridge.sendToolResult(t.result); await sleep(1000);
  const main = frame.locator('.step[data-state="now"] [data-primary]');
  await main.click(); await frame.evaluate(() => document.activeElement?.blur());
  for (let k = 0; k < 8 && !(await frame.locator('.step[data-state="now"] textarea.code-guess').count()); k++) { await frame.locator('body').press('Alt+ArrowRight'); await sleep(150); }
  const card = frame.locator('.step[data-state="now"]');
  await card.locator('textarea.code-guess').fill('4 pear'); await main.click();
  const see = () => frame.evaluate(() => { const c = document.querySelector('.step[data-state="now"]'); const g = c.querySelector('[data-primary]'); return { main: g.textContent.trim(), busy: g.getAttribute('aria-busy'), off: g.getAttribute('aria-disabled'), status: c.querySelector('.status').textContent, didnt: c.querySelector('.py-down').hidden ? null : c.querySelector('.py-down').innerText.replace(/\s+/g, ' ').slice(0, 120) }; });
  log(s(), 'pressed Run to check', await see());
  let was = '';
  while (Date.now() - t0 < 110000) { const now = await see(); const j = JSON.stringify(now); if (j !== was) { log(s(), now); was = j; } if (now.didnt) break; await sleep(500); }
  await sleep(300); await card.locator('.py-down button').filter({ hasText: 'Ask Claude' }).click(); await sleep(600);
  log(s(), 'pressed “Ask Claude to check my guess”: messages to Claude', seen.messages.length, await see());
} finally { await browser.close(); }
