// Plays lesson.html as any browser opens it, from the file: wrong on purpose the first time, right in the review.  node play.mjs [dark] [width]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/home/user/visualize-mcp/package.json')('playwright');
const dark = process.argv.includes('dark'), width = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 760);
const out = new URL(`look/${dark ? 'dark' : 'light'}-${width}/`, import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height: width < 600 ? 844 : 900 }, colorScheme: dark ? 'dark' : 'light', deviceScaleFactor: 1.5, hasTouch: width < 600, isMobile: width < 600 });
page.setDefaultTimeout(15000);
const errors = [];
page.on('pageerror', (e) => errors.push(e.stack));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
let n = 0;
const shot = async (name) => page.screenshot({ path: `${out}${String(++n).padStart(2, '0')}-${name}.png`, fullPage: true });
const card = page.locator('.step[data-state="now"] .cell');
const main = page.locator('[data-primary]:visible').first();
const rest = async () => {
  await page.waitForTimeout(120);
  await page.waitForFunction(() => { const c = document.querySelector('.step[data-state="now"] .cell'); const s = c?.querySelector('.scene'); const go = c?.querySelector('[data-primary]'); return (!s || (s.dataset.sharp !== undefined && s.dataset.moving === undefined)) && go?.getAttribute('aria-busy') === null; });
  await page.waitForTimeout(250);
};
const words = async () => (await card.innerText()).replace(/\s+/g, ' ').slice(0, 420);
const go = async () => { await main.click(); await rest(); };
await page.goto(new URL('lesson.html', import.meta.url).href);
await main.waitFor();
await shot('opening');
await go(); await shot('note'); console.log('1', await words());
await go();
const answer = async (k) => { await card.locator('.opt').nth(k).click(); await main.click(); await rest(); };
console.log('2', await words()); await shot('wooden-question');
await answer(0); await shot('wooden-3d');
for (const name of ['push', 'lift', 'pull']) { await go(); console.log('  ', name, await words()); await shot(`wooden-${name}`); }
await go(); await shot('pairs'); console.log('3', await words());
await go(); console.log('4', await words()); await shot('lock-question');
await answer(1); await shot('lock-3d');
await go(); console.log('   proof', await words()); await shot('lock-proof');
await go(); await shot('lock-right-key');
await go(); console.log('5', await words()); await shot('quiz-1');
// The quiz: the first wrong and then right, the second right, the third put in order. Then the review, all right, and the recap.
await card.locator('.opt').nth(0).click(); await main.click(); await page.waitForTimeout(300); await shot('quiz-1-wrong'); console.log('   ', await words());
const right = ['It lifts the pins out', 'One pin still blocks', 'A pin stands across', 'The plug stays', 'A little too low'];
const order = ['The notches of the key lift the pins', 'Each pair of pins meets at the edge of the plug', 'The plug turns', 'The bolt slides out of the door frame'];
for (let k = 0; k < 40; k++) {
  const state = await page.evaluate(() => { const step = document.querySelector('.step[data-state="now"]'); const go = step.querySelector('[data-primary]'); return { id: step.id, go: go?.textContent.trim() ?? null, off: go?.getAttribute('aria-disabled') === 'true' }; });
  if (/recap/.test(state.id)) break;
  if (state.off) {
    for (const words of right) { const row = card.locator('.opt', { hasText: words }).first(); if (await row.count()) { await row.click(); break; } }
    for (const [to, item] of order.entries()) while (await card.locator('.order-list li').count() && !(await card.locator('.order-list li').nth(to).innerText()).includes(item)) await card.getByRole('button', { name: `Move "${item}" up` }).click();
  }
  await main.click(); await rest();
  const after = await words();
  console.log(state.id, '|', state.go, '|', after.slice(0, 260));
  await shot(`${state.id.replace('step-', '')}-${k}`);
}
await shot('recap'); console.log('recap', await words());
console.log('errors', errors);
await browser.close();
