// Near a part, then on to another one: is the picture's inside pushed up, so that "Whole picture" is gone?
// With a true mouse press at the name's place, and by the keyboard; not with the test tool's own click.
import { open, stop } from '../drive.mjs';
const [theme = 'dark', w = '1280', h = '800', mode = 'full', step = '5'] = process.argv.slice(2);
const S = await open({ name: 'scene', theme, width: +w, height: +h, mode, out: `near-scroll-${mode}-${w}-${step}` });
const { frame, card, tab } = S;
const settle = async () => { await tab.waitForTimeout(1200); await S.rest(); };
const inside = () => card.locator('.scene').evaluate((s) => {
  const out = []; for (const e of [s, ...s.querySelectorAll('*')]) if (e.scrollTop || e.scrollLeft) out.push(`${e.className || e.tagName}: ${e.scrollTop}/${e.scrollLeft}`);
  const b = s.getBoundingClientRect(); const w = [...s.querySelectorAll('button')].find((x) => /Whole picture/.test(x.textContent))?.getBoundingClientRect(); const sl = s.querySelector('.scene-slip')?.getBoundingClientRect();
  return { scrolled: out, near: s.dataset.near, whole: w && Math.round(w.top - b.top), slipToFoot: sl && Math.round(b.bottom - sl.bottom), focus: document.activeElement?.textContent?.slice(0, 30) };
});
const offset = async () => (mode === 'own' ? { x: 0, y: 0 } : await tab.locator('#f').boundingBox());
const names = () => card.locator('.scene-name:visible').evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim().replace(/\s+/g, ' '), x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top, bottom: r.bottom }; }));
const press = async (n) => { const o = await offset(); await tab.mouse.click(o.x + n.x, o.y + n.y); await settle(); };
try {
  await frame.locator('#chips .chip').nth(+step).click(); await S.rest(); await settle();
  await S.pick(1); await S.main.click(); await tab.waitForTimeout(2500); await S.rest();
  while (!(await card.locator('.band > .comment:visible').count())) { await S.main.click(); await tab.waitForTimeout(1500); await S.rest(); }
  await settle();
  const first = await names(); console.log('names', first.map((n) => n.t).join(', '));
  for (let a = 0; a < first.length; a++) {
    const from = await names(); await press(from[a]); console.log(`by mouse near ${from[a].t}:`, JSON.stringify(await inside()));
    const next = await names();
    for (let b = 0; b < next.length; b++) {
      const cur = await names(); const n = cur.find((x) => x.t === next[b].t); if (!n) continue;
      const box = await card.locator('.scene').evaluate((s) => { const r = s.getBoundingClientRect(); return [r.top, r.bottom]; });
      await press(n); const i = await inside();
      console.log(`   then ${n.t} (name ${Math.round(n.top - box[0])}..${Math.round(n.bottom - box[0])} of ${Math.round(box[1] - box[0])}):`, JSON.stringify(i));
      if (i.scrolled.length || i.whole < 0 || i.slipToFoot > 40) { await S.snap(`near ${from[a].t}, then ${n.t}: pushed`); }
    }
    await tab.keyboard.press('Escape'); await settle();
    if (a === 2) break;
  }
  // By the keyboard: Tab from Whole picture through the names, Enter on each.
  const start = await names(); await press(start[0]);
  for (let k = 0; k < 6; k++) { await tab.keyboard.press('Tab'); await S.rest(); console.log('by keys, on', JSON.stringify(await inside())); }
  await S.snap('after six tabs');
  await tab.keyboard.press('Enter'); await settle(); console.log('Enter:', JSON.stringify(await inside())); await S.snap('Enter on that name');
} catch (e) { console.log('STOPPED', e.message.slice(0, 700)); await S.snap('stopped', { rest: false }); }
await S.close(); await stop();
