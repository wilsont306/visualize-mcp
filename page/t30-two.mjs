// Two lessons open at once in one browser, with storage shared: does the one opened first undo what was set in the other?
import { launch, open, show, log, press, H, sleep, state } from './lib.mjs';
const browser = await launch();
const same = { sandbox: 'allow-scripts allow-same-origin', mode: 'fullscreen', view: [1100, 850] };
const kept = (frame) => frame.evaluate(() => { try { return localStorage.getItem('learn-settings'); } catch (e) { return String(e).slice(0, 80); } });
const look = (frame) => frame.evaluate(() => ({ text: document.documentElement.dataset.text, look: document.documentElement.dataset.theme, font: document.documentElement.dataset.font }));
const set = async (frame, value) => { await frame.locator('#settings-btn').click(); await frame.locator(`#settings input[value="${value}"]`).check({ force: true }); await frame.locator('#settings-btn').click(); };
try {
  const a = await open(browser, same);
  await show(a, 'cell'); await press(a.frame);
  const b = await open(browser, { ...same, ctx: a.ctx });
  await show(b, 'sort'); await press(b.frame);
  log('both open; kept', await kept(a.frame));
  await set(b.frame, 'larger');
  log('second page: text Larger; kept', await kept(b.frame), 'first page looks', await look(a.frame));
  await set(a.frame, 'dark');
  log('then the first page: color Dark; kept', await kept(a.frame));
  const c = await open(browser, { ...same, ctx: a.ctx });
  await show(c, 'sn2');
  log('a third lesson opened after looks', await look(c.frame));
  // Work in one leaves the other alone.
  await H.now(a.frame).locator('.opt').first().click(); await press(a.frame);
  log('first answered', (await state(a.frame)).band, '| second still', (await state(b.frame)).step, (await state(b.frame)).band);
  log('errors', a.seen.errors, b.seen.errors, c.seen.errors);
} finally { await browser.close(); }
