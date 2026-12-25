// Opens a lesson file written by the installed server, as a student would from the "File:" line, and answers it to the end.
import { chromium, launch } from './host.mjs';
const [, , file, shots, blocked] = process.argv;
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1100, height: 800 }, reducedMotion: 'reduce' });
const tab = await ctx.newPage();
const errors = [], requests = [];
tab.on('pageerror', (e) => errors.push(`pageerror ${e.stack}`)); tab.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(`${m.type()} ${m.text()}`); });
tab.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) requests.push(r.url()); });
const t0 = performance.now();
await tab.goto(`file://${file}`);
await tab.locator('.step[data-state="now"]').waitFor({ timeout: 20000 });
console.log('opened in', Math.round(performance.now() - t0), 'ms; title:', await tab.title());
await tab.screenshot({ path: `${shots}-0-goal.png` });
const now = () => tab.locator('.step[data-state="now"]');
const seenSteps = [];
for (let i = 0; i < 60; i++) {
  const id = await now().getAttribute('id');
  const label = (await now().locator('[data-primary] .go-label').first().textContent({ timeout: 5000 }).catch(() => '(none)')).trim();
  const off = await now().locator('[data-primary]').first().getAttribute('aria-disabled').catch(() => null);
  const line = `${id}: "${label}"${off === 'true' ? ' (off)' : ''}`;
  if (seenSteps.at(-1) !== line) { seenSteps.push(line); }
  if (id === 'step-recap') break;
  // Give an answer where one is asked for.
  if (await now().locator('.opt:not([aria-disabled="true"])').count() && off === 'true') { await now().locator('.opt').first().click(); }
  else if (await now().locator('input.answer, .answer').count() && off === 'true') { await now().locator('.answer').first().fill('15'); }
  if (/^(Next move|Show move|Watch)/.test(label) && i > 25) { await tab.keyboard.press('Alt+ArrowRight'); continue; }
  const p = now().locator('[data-primary]').first();
  if ((await p.getAttribute('aria-disabled')) === 'true') { await tab.keyboard.press('Alt+ArrowRight'); continue; }
  await p.click();
  await tab.waitForTimeout(150);
}
console.log(seenSteps.join('\n'));
await tab.screenshot({ path: `${shots}-9-end.png`, fullPage: true });
console.log('errors:', JSON.stringify(errors, null, 1)); console.log('requests:', JSON.stringify([...new Set(requests)]));
await browser.close();
