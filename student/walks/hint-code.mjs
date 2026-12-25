// A code exercise and a problem of the review: missed, the hint, then right. What stands under it?
import { open, stop } from '../drive.mjs';
const S = await open({ name: 'python', width: 1280, height: 800, mode: 'full', out: 'hint-code' });
const { frame, card, tab } = S;
const ran = () => frame.waitForFunction(() => { const c = document.querySelector('.step[data-state="now"]'); return !c.querySelector('[data-primary][aria-busy="true"]') && !/Running|Loading/.test(c.querySelector('.status')?.textContent ?? ''); }, null, { timeout: 60000 }).then(() => S.rest());
const words = async (l) => { await S.snap(l); console.log(`${l} | main: ${await S.label()} |`, JSON.stringify((await card.locator('.band > .comment:visible').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').slice(0, 200)))); };
try {
  await frame.locator('#chips .chip').nth(8).click(); await S.rest();
  await S.main.click(); await ran(); await words('8 missed');
  await S.btn('Need a hint?'); await words('8 its hint');
  await card.locator('textarea:visible').first().fill('for n in range(1, 6):\n    print(n * n)'); await S.main.click(); await ran(); await words('8 right after the hint');
} catch (e) { console.log('STOPPED', e.message.slice(0, 500)); await S.snap('stopped', { rest: false }); }
await S.close(); await stop();
