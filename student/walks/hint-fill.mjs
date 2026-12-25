// Naming parts: every name wrong, the hint (it fills one in), then every name of one's own wrong again. What is counted?
import { open, stop } from '../drive.mjs';
const S = await open({ name: 'sn2', width: 1280, height: 800, mode: 'full', out: 'hint-fill' });
const { frame, card, tab } = S;
const words = async (l) => { await S.rest(); await tab.waitForTimeout(250); await S.snap(l); console.log(`${l} | main: ${await S.label()} |`, JSON.stringify((await card.locator('.band > .comment:visible').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').slice(0, 200)))); };
const put = async (names) => { for (const [k, name] of Object.entries(names)) { const at = card.locator('select:visible'); const n = await at.count(); let done = false; for (let i = 0; i < n && !done; i++) { const lab = await at.nth(i).evaluate((s) => (s.getAttribute('aria-label') ?? '') + ' ' + (s.closest('li, .row, tr, div')?.innerText ?? '')); if (new RegExp(`\\b${k}\\b`).test(lab)) { await at.nth(i).selectOption({ label: name }); done = true; } } if (!done) console.log('no box for', k); } };
try {
  await frame.locator('#chips .chip').nth(4).click(); await S.rest();
  await card.getByRole('button', { name: 'Skip', exact: true }).click(); await S.rest(); for (let k = 0; k < 3 && /Next question/.test(await S.label()); k++) await S.go();
  await words('4.2'); const sel = card.locator('select:visible'); console.log(await sel.count(), 'boxes', JSON.stringify(await sel.evaluateAll((l) => l.map((s) => s.getAttribute('aria-label')))));
  const mine = ['2,000,000', '40,000', '500', 'under 1']; for (let i = 0; i < 4; i++) await sel.nth(i).selectOption({ label: mine[i] });
  await S.main.click(); await words('every name wrong');
  await S.btn('Need a hint?'); await words('the hint');
  const left = card.locator('select:visible'); console.log(await left.count(), 'boxes left', JSON.stringify(await left.evaluateAll((l) => l.map((s) => [...s.options].map((o) => o.text)))));
  const again = ['500', 'under 1', '2,000,000']; for (let i = 0; i < 3; i++) await left.nth(i).selectOption({ label: again[i] });
  await S.main.click(); await words('every name of my own wrong again');
} catch (e) { console.log('STOPPED', e.message.slice(0, 500)); await S.snap('stopped', { rest: false }); }
await S.close(); await stop();
