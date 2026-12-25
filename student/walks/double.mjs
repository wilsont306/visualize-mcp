// Two quick presses on the main button, 120 ms apart, on every card of a lesson that goes on by itself: how many steps
// does the student pass? And on Check with a wrong answer: is the comment still there?
// node walks/double.mjs <lesson> <width> <height> <mode>
import { open, stop } from '../drive.mjs';
const [name = 'photosynthesis', w = '390', h = '844', mode = 'full', gap = '120'] = process.argv.slice(2);
const S = await open({ name, width: +w, height: +h, mode, out: `double-${name}-${mode}-${w}x${h}` });
const { frame, card, tab } = S;
const goTo = async (k) => {
  if (+w < 600) { await frame.locator('#segs').click(); await S.rest(); await frame.locator('#map-list .map-row').nth(k).click(); }
  else await frame.locator('#chips .chip').nth(k).click();
  await S.rest(); await tab.waitForTimeout(350);
};
const twice = async () => {
  await S.main.scrollIntoViewIfNeeded();
  await S.rest();
  const b = await S.main.boundingBox();
  const x = b.x + b.width * 0.62, y = b.y + b.height / 2;
  const press = () => (+w < 600 ? tab.touchscreen.tap(x, y) : tab.mouse.click(x, y));
  await press(); await tab.waitForTimeout(+gap); await press(); await S.rest(); await tab.waitForTimeout(250); await S.rest();
};
const cards = await frame.locator(+w < 600 ? '#segs > *' : '#chips .chip').count();
try {
  const n = +w < 600 ? 40 : cards;
  for (let k = 0; k < n; k++) {
    try { await goTo(k); } catch { break; }
    const from = await S.at(); const label = await S.label();
    if (/recap/.test(from)) break;
    const off = await S.main.evaluate((b) => b.getAttribute('aria-disabled') === 'true' || b.disabled);
    if (!off) { await twice(); const to = await S.at(); const c = (await card.locator('.band > .comment:visible').allInnerTexts()).map((t) => t.slice(0, 60)); console.log(`${from} "${label}" twice -> ${to} "${await S.label()}"`, c.length ? JSON.stringify(c) : ''); await S.snap(`${from} twice`); }
    else {
      // A question: the first wrong pick, then Check twice.
      const opts = card.locator('.opt:visible'); const count = await opts.count();
      if (!count) { console.log(`${from}: main is off, no options`); continue; }
      for (let j = 0; j < count; j++) {
        await goTo(k); if (!(await opts.count())) break;
        await opts.nth(j).click(); await S.rest();
        await twice(); const c = (await card.locator('.band > .comment:visible').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').slice(0, 60));
        console.log(`${from} pick ${j}, Check twice -> ${await S.at()} "${await S.label()}" comments ${JSON.stringify(c)}`); await S.snap(`${from} pick ${j}, Check twice`);
        break;
      }
    }
  }
} catch (e) { console.log('STOPPED', e.message.slice(0, 500)); await S.snap('stopped', { rest: false }); }
await S.close(); await stop();
